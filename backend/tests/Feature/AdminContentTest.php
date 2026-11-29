<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\Redirect;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminContentTest extends TestCase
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

    private function payload(array $overrides = []): array
    {
        return array_replace_recursive([
            'name' => ['en' => 'Payroll System'],
            'slug' => 'payroll',
            'summary' => ['en' => 'Salaries in one place.'],
            'status' => 'draft',
            'features' => ['en' => [['title' => 'Payslips', 'text' => 'Generate payslips', 'icon' => 'Wallet']]],
            'faqs' => ['en' => [['question' => 'Is EPF supported?', 'answer' => 'Ask our team.']]],
        ], $overrides);
    }

    public function test_content_manager_can_create_a_draft_with_structured_fields(): void
    {
        $this->actingAsRole('content_manager');

        $this->postJson('/api/v1/admin/content/products', $this->payload())
            ->assertCreated()
            ->assertJsonPath('data.name.en', 'Payroll System')
            ->assertJsonPath('data.features.en.0.title', 'Payslips');

        $this->assertDatabaseHas('activity_logs', ['action' => 'content_created']);
    }

    public function test_rich_text_is_sanitized_when_saved(): void
    {
        $this->actingAsRole('content_manager');

        $this->postJson('/api/v1/admin/content/products', $this->payload([
            'body' => ['en' => '<p onclick="x()">Hello<script>alert(1)</script></p>'],
        ]))->assertCreated();

        $this->assertSame('<p>Hello</p>', Product::sole()->getTranslation('body', 'en'));
    }

    public function test_validation_rejects_bad_slugs_and_unknown_icons(): void
    {
        $this->actingAsRole('content_manager');

        $this->postJson('/api/v1/admin/content/products', $this->payload(['slug' => 'Bad Slug!', 'icon' => 'Skull']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['slug', 'icon']);
    }

    public function test_publishing_requires_publish_permission(): void
    {
        $user = $this->actingAsRole('content_manager');
        $user->revokePermissionTo('content.publish'); // simulate a writer without publish rights
        $user->syncPermissions(array_diff($user->getAllPermissions()->pluck('name')->all(), ['content.publish']));
        $user->removeRole('content_manager');
        $user->givePermissionTo(['products.manage', 'dashboard.view']);
        $this->actingAs($user->fresh());

        $this->postJson('/api/v1/admin/content/products', $this->payload(['status' => 'published']))->assertForbidden();
        $this->postJson('/api/v1/admin/content/products', $this->payload())->assertCreated();
    }

    public function test_other_roles_cannot_edit_products(): void
    {
        $this->actingAsRole('hr_manager');

        $this->getJson('/api/v1/admin/content/products')->assertForbidden();
        $this->postJson('/api/v1/admin/content/products', $this->payload())->assertForbidden();
    }

    public function test_placeholders_block_publishing_through_the_api(): void
    {
        $this->actingAsRole('content_manager');

        $this->postJson('/api/v1/admin/content/products', $this->payload([
            'status' => 'published',
            'summary' => ['en' => '[ADD APPROVED SUMMARY]'],
        ]))->assertUnprocessable()->assertJsonValidationErrors('status');
    }

    public function test_changing_a_published_slug_creates_a_redirect_and_a_revision(): void
    {
        $this->actingAsRole('content_manager');
        $id = $this->postJson('/api/v1/admin/content/products', $this->payload(['status' => 'published']))->json('data.id');

        $this->putJson("/api/v1/admin/content/products/{$id}", $this->payload(['status' => 'published', 'slug' => 'payroll-system']))->assertOk();

        $this->assertDatabaseHas('redirects', ['from_path' => '/products/payroll', 'to_path' => '/products/payroll-system', 'status_code' => 301]);
        $this->getJson("/api/v1/admin/content/products/{$id}/revisions")->assertOk()->assertJsonCount(1, 'data');
    }

    public function test_renaming_back_does_not_create_a_redirect_loop(): void
    {
        $this->actingAsRole('content_manager');
        $id = $this->postJson('/api/v1/admin/content/products', $this->payload(['status' => 'published']))->json('data.id');

        $this->putJson("/api/v1/admin/content/products/{$id}", $this->payload(['status' => 'published', 'slug' => 'payroll-system']))->assertOk();
        $this->putJson("/api/v1/admin/content/products/{$id}", $this->payload(['status' => 'published', 'slug' => 'payroll']))->assertOk();

        $this->assertSame(0, Redirect::where('from_path', '/products/payroll')->count());
        $this->assertDatabaseHas('redirects', ['from_path' => '/products/payroll-system', 'to_path' => '/products/payroll']);
    }

    public function test_a_revision_can_be_restored(): void
    {
        $this->actingAsRole('content_manager');
        $id = $this->postJson('/api/v1/admin/content/products', $this->payload())->json('data.id');
        $this->putJson("/api/v1/admin/content/products/{$id}", $this->payload(['name' => ['en' => 'Renamed']]))->assertOk();

        $revision = $this->getJson("/api/v1/admin/content/products/{$id}/revisions")->json('data.0.id');
        $this->postJson("/api/v1/admin/content/products/{$id}/revisions/{$revision}/restore")
            ->assertOk()
            ->assertJsonPath('data.name.en', 'Payroll System');
    }

    public function test_delete_moves_to_trash_and_can_be_restored(): void
    {
        $this->actingAsRole('content_manager');
        $id = $this->postJson('/api/v1/admin/content/products', $this->payload())->json('data.id');

        $this->deleteJson("/api/v1/admin/content/products/{$id}")->assertNoContent();
        $this->assertSoftDeleted('products', ['id' => $id]);
        $this->getJson('/api/v1/admin/content/products?status=trashed')->assertOk()->assertJsonCount(1, 'data');

        $this->postJson("/api/v1/admin/content/products/{$id}/restore")->assertOk();
        $this->assertNotSoftDeleted('products', ['id' => $id]);
    }

    public function test_unknown_content_types_return_404(): void
    {
        $this->actingAsRole('super_admin');
        $this->getJson('/api/v1/admin/content/users')->assertNotFound();
    }
}
