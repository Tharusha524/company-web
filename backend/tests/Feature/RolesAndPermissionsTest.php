<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RolesAndPermissionsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
    }

    private function userWithRole(string $role): User
    {
        return tap(User::factory()->create(), fn (User $u) => $u->assignRole($role));
    }

    public function test_super_admin_can_do_everything(): void
    {
        $user = $this->userWithRole('super_admin');

        $this->assertTrue($user->can('roles.manage'));
        $this->assertTrue($user->can('applications.view'));
    }

    public function test_administrator_cannot_manage_roles(): void
    {
        $user = $this->userWithRole('administrator');

        $this->assertTrue($user->can('users.manage'));
        $this->assertFalse($user->can('roles.manage'));
    }

    public function test_content_manager_has_least_privilege(): void
    {
        $user = $this->userWithRole('content_manager');

        $this->assertTrue($user->can('products.manage'));
        $this->assertFalse($user->can('users.manage'));
        $this->assertFalse($user->can('applications.view'));
        $this->assertFalse($user->can('settings.manage'));
    }

    public function test_only_hr_and_admins_can_see_job_applications(): void
    {
        $this->assertTrue($this->userWithRole('hr_manager')->can('applications.view'));
        $this->assertFalse($this->userWithRole('marketing_manager')->can('applications.view'));
        $this->assertFalse($this->userWithRole('project_manager')->can('applications.view'));
    }
}
