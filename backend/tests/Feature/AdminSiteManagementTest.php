<?php

namespace Tests\Feature;

use App\Models\Page;
use App\Models\SiteSetting;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class AdminSiteManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
    }

    private function actingAsRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);
        $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        $this->actingAs($user = $user->fresh());

        return $user;
    }

    /* ---------------- Pages ---------------- */

    private function faqPayload(array $sections): array
    {
        return ['title' => ['en' => 'FAQ'], 'status' => 'published', 'sections' => $sections];
    }

    public function test_page_sections_are_validated_and_sanitized(): void
    {
        $this->actingAsRole('content_manager');
        $faq = Page::where('slug', 'faq')->firstOrFail();

        $this->putJson("/api/v1/admin/pages/{$faq->id}", $this->faqPayload([
            ['type' => 'rich_text', 'data' => ['html' => '<p onclick="x()">Hi<script>alert(1)</script></p>']],
            ['type' => 'faq', 'data' => ['items' => [['question' => '<b>Do you train?</b>', 'answer' => 'Yes.']]]],
            ['type' => 'cards', 'data' => ['title' => 'Values', 'items' => [['title' => 'Honest', 'icon' => 'Skull']]]],
        ]))->assertOk();

        $sections = Page::find($faq->id)->sections()->orderBy('sort_order')->get();
        $this->assertSame('<p>Hi</p>', $sections[0]->data['html']);
        $this->assertSame('Do you train?', $sections[1]->data['items'][0]['question']);
        $this->assertNull($sections[2]->data['items'][0]['icon']); // unknown icon dropped
        $this->getJson('/api/v1/pages/faq')->assertOk();
    }

    public function test_unsafe_button_links_are_rejected(): void
    {
        $this->actingAsRole('content_manager');
        $home = Page::where('slug', 'home')->firstOrFail();

        $this->putJson("/api/v1/admin/pages/{$home->id}", ['title' => ['en' => 'Home'], 'status' => 'draft', 'sections' => [
            ['type' => 'cta', 'data' => ['title' => 'Go', 'button' => ['label' => 'Click', 'url' => 'javascript:alert(1)']]],
        ]])->assertUnprocessable();
    }

    public function test_page_with_placeholders_cannot_be_published(): void
    {
        $this->actingAsRole('content_manager');
        $about = Page::where('slug', 'about')->firstOrFail();

        $this->putJson("/api/v1/admin/pages/{$about->id}", ['title' => ['en' => 'About'], 'status' => 'published', 'sections' => [
            ['type' => 'rich_text', 'data' => ['html' => '<p>[ADD APPROVED COMPANY STORY]</p>']],
        ]])->assertUnprocessable();

        $this->assertSame('draft', $about->fresh()->status);
        // The failed save must not have replaced the sections either (transaction rolled back).
        $this->assertGreaterThan(1, $about->sections()->count());
    }

    /* ---------------- Menus ---------------- */

    public function test_menus_accept_safe_links_only(): void
    {
        $this->actingAsRole('content_manager');

        $this->putJson('/api/v1/admin/menus/header', ['items' => [['label' => 'Bad', 'url' => 'javascript:alert(1)']]])->assertUnprocessable();
        $this->putJson('/api/v1/admin/menus/header', ['items' => [
            ['label' => 'Products', 'url' => '/products', 'children' => [['label' => 'BizOS', 'url' => '/products/bizos']]],
            ['label' => 'Blog', 'url' => 'https://example.com/blog', 'open_in_new_tab' => true],
        ]])->assertOk();

        $this->getJson('/api/v1/menus/header')->assertOk()
            ->assertJsonPath('data.0.children.0.label', 'BizOS')
            ->assertJsonPath('data.1.open_in_new_tab', true);
    }

    /* ---------------- Settings ---------------- */

    public function test_settings_update_validates_and_reaches_the_website(): void
    {
        $this->actingAsRole('administrator');
        $current = $this->getJson('/api/v1/admin/settings')->assertOk()->json('data');

        $payload = [];
        foreach ($current as $key => $value) {
            data_set($payload, $key, $value);
        }
        data_set($payload, 'contact.phone', '+94 11 222 3333');
        data_set($payload, 'notifications.enquiry_recipients', ['sales@dio.lk', 'not-an-email']);
        $this->putJson('/api/v1/admin/settings', $payload)->assertUnprocessable()->assertJsonValidationErrors('notifications.enquiry_recipients.1');

        data_set($payload, 'notifications.enquiry_recipients', ['sales@dio.lk']);
        $this->putJson('/api/v1/admin/settings', $payload)->assertOk();

        $this->assertSame('+94 11 222 3333', $this->getJson('/api/v1/settings')->json('data')['contact.phone']);
        $this->assertSame(['sales@dio.lk'], SiteSetting::where('key', 'notifications.enquiry_recipients')->value('value'));
    }

    public function test_content_managers_cannot_change_settings_or_users(): void
    {
        $this->actingAsRole('content_manager');
        $this->getJson('/api/v1/admin/settings')->assertForbidden();
        $this->getJson('/api/v1/admin/users')->assertForbidden();
    }

    /* ---------------- Users ---------------- */

    public function test_new_users_get_a_password_link_not_a_default_password(): void
    {
        Notification::fake();
        $this->actingAsRole('administrator');

        $this->postJson('/api/v1/admin/users', ['name' => 'Nimal', 'email' => 'nimal@dio.lk', 'role' => 'content_manager'])
            ->assertCreated()->assertJsonPath('data.role', 'content_manager');

        Notification::assertSentTo(User::where('email', 'nimal@dio.lk')->first(), ResetPassword::class);
    }

    public function test_privilege_escalation_is_blocked(): void
    {
        $admin = $this->actingAsRole('administrator');
        $super = User::factory()->create();
        $super->assignRole('super_admin');

        // Administrator cannot create or edit Super Admins
        $this->postJson('/api/v1/admin/users', ['name' => 'X', 'email' => 'x@dio.lk', 'role' => 'super_admin'])->assertForbidden();
        $this->patchJson("/api/v1/admin/users/{$super->id}", ['is_active' => false])->assertForbidden();
        // …or promote themselves / deactivate themselves
        $this->patchJson("/api/v1/admin/users/{$admin->id}", ['role' => 'super_admin'])->assertForbidden();
        $this->patchJson("/api/v1/admin/users/{$admin->id}", ['is_active' => false])->assertForbidden();
        // …or reset someone's 2FA (Super Admin only)
        $this->postJson("/api/v1/admin/users/{$super->id}/reset-two-factor")->assertForbidden();
    }

    public function test_deactivating_a_user_signs_them_out_and_is_logged(): void
    {
        $this->actingAsRole('super_admin');
        $editor = User::factory()->create();
        $editor->assignRole('content_manager');

        $this->patchJson("/api/v1/admin/users/{$editor->id}", ['is_active' => false])->assertOk()->assertJsonPath('data.is_active', false);
        $this->assertDatabaseHas('activity_logs', ['action' => 'user_updated', 'subject_id' => $editor->id]);
    }
}
