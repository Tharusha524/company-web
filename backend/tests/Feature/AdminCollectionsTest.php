<?php

namespace Tests\Feature;

use App\Models\Testimonial;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminCollectionsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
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

    public function test_team_members_can_be_managed_and_shown(): void
    {
        $this->actingAsRole('content_manager');

        $id = $this->postJson('/api/v1/admin/collections/team', [
            'name' => 'Vishmi Sandamali', 'role' => ['en' => 'Managing Director'], 'is_leadership' => true, 'is_visible' => true,
            'social_links' => [['label' => 'LinkedIn', 'url' => 'https://linkedin.com/in/example']],
        ])->assertCreated()->json('data.id');

        $this->getJson('/api/v1/team')->assertOk()->assertJsonPath('data.0.role', 'Managing Director');
        $this->putJson("/api/v1/admin/collections/team/{$id}", ['name' => 'Vishmi Sandamali', 'role' => ['en' => 'MD'], 'is_visible' => false])->assertOk();
        $this->getJson('/api/v1/team')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_testimonial_approval_workflow(): void
    {
        // Marketing can write testimonials but cannot approve them.
        $this->actingAsRole('marketing_manager');
        $id = $this->postJson('/api/v1/admin/collections/testimonials', [
            'author_name' => 'Kamal', 'quote' => ['en' => 'Great POS system.'], 'consent_obtained' => true, 'is_visible' => true,
        ])->assertCreated()->assertJsonPath('data.approval_status', 'pending')->assertJsonPath('data.is_visible', false)->json('data.id');

        $this->postJson("/api/v1/admin/testimonials/{$id}/approve")->assertForbidden();
        $this->getJson('/api/v1/testimonials')->assertJsonCount(0, 'data');

        // An administrator approves; then marketing makes it visible.
        $this->actingAsRole('administrator');
        $this->postJson("/api/v1/admin/testimonials/{$id}/approve")->assertOk()->assertJsonPath('data.approval_status', 'approved');
        $this->putJson("/api/v1/admin/collections/testimonials/{$id}", [
            'author_name' => 'Kamal', 'quote' => ['en' => 'Great POS system.'], 'consent_obtained' => true, 'is_visible' => true,
        ])->assertOk()->assertJsonPath('data.is_visible', true);
        $this->getJson('/api/v1/testimonials')->assertJsonCount(1, 'data');

        // Changing the approved quote sends it back for approval and hides it.
        $this->putJson("/api/v1/admin/collections/testimonials/{$id}", [
            'author_name' => 'Kamal', 'quote' => ['en' => 'The best POS in Sri Lanka!'], 'consent_obtained' => true, 'is_visible' => true,
        ])->assertOk()->assertJsonPath('data.approval_status', 'pending')->assertJsonPath('data.is_visible', false);
        $this->getJson('/api/v1/testimonials')->assertJsonCount(0, 'data');
    }

    public function test_testimonials_cannot_be_approved_without_consent(): void
    {
        $this->actingAsRole('administrator');
        $t = Testimonial::create(['author_name' => 'Ruwan', 'quote' => ['en' => 'Nice'], 'consent_obtained' => false]);

        $this->postJson("/api/v1/admin/testimonials/{$t->id}/approve")->assertUnprocessable()->assertJsonValidationErrors('consent_obtained');
    }

    public function test_client_logo_cannot_be_shown_without_permission(): void
    {
        $this->actingAsRole('project_manager');

        $this->postJson('/api/v1/admin/collections/clients', ['name' => 'Big Supermarket', 'display_permission' => false, 'is_visible' => true])
            ->assertUnprocessable()->assertJsonValidationErrors('is_visible');
        $this->postJson('/api/v1/admin/collections/clients', ['name' => 'Big Supermarket', 'display_permission' => true, 'is_visible' => true])->assertCreated();
        $this->getJson('/api/v1/clients')->assertJsonCount(1, 'data');
    }

    public function test_categories_validate_slugs(): void
    {
        $this->actingAsRole('content_manager');

        $this->postJson('/api/v1/admin/collections/product-categories', ['name' => ['en' => 'POS'], 'slug' => 'Bad Slug'])->assertUnprocessable();
        $this->postJson('/api/v1/admin/collections/product-categories', ['name' => ['en' => 'POS'], 'slug' => 'pos'])->assertCreated();
        $this->postJson('/api/v1/admin/collections/product-categories', ['name' => ['en' => 'POS 2'], 'slug' => 'pos'])->assertUnprocessable(); // unique
    }

    public function test_redirects_are_validated_and_followed(): void
    {
        $this->actingAsRole('marketing_manager'); // has seo.manage

        $this->postJson('/api/v1/admin/collections/redirects', ['from_path' => '/admin', 'to_path' => '/', 'status_code' => 301])->assertUnprocessable();
        $this->postJson('/api/v1/admin/collections/redirects', ['from_path' => '/old', 'to_path' => '/old', 'status_code' => 301])->assertUnprocessable();
        $this->postJson('/api/v1/admin/collections/redirects', ['from_path' => '/old', 'to_path' => 'javascript:alert(1)', 'status_code' => 301])->assertUnprocessable();
        $this->postJson('/api/v1/admin/collections/redirects', ['from_path' => '/old-pos', 'to_path' => '/products/supermarket-pos', 'status_code' => 301, 'is_active' => true])->assertCreated();

        $this->getJson('/api/v1/redirect?path=/old-pos')->assertOk()->assertJsonPath('data.to', '/products/supermarket-pos');
        $this->getJson('/api/v1/redirect?path=/nothing')->assertNotFound();
    }

    public function test_permissions_are_enforced(): void
    {
        $this->actingAsRole('hr_manager');

        foreach (['team', 'clients', 'testimonials', 'redirects', 'product-categories'] as $type) {
            $this->getJson("/api/v1/admin/collections/{$type}")->assertForbidden();
        }
        $this->getJson('/api/v1/admin/collections/users')->assertNotFound();
    }
}
