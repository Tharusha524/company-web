<?php

namespace Tests\Feature;

use App\Models\ActivityLog;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminAuthTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'Correct-Horse-9!';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);

        // Behave like the admin SPA: requests come from a Sanctum stateful origin, so sessions apply.
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin', 'Origin' => 'http://127.0.0.1:5173']);
    }

    private function admin(string $role = 'super_admin', bool $twoFactor = false, bool $active = true): User
    {
        $user = User::factory()->create(['email' => "{$role}@dio.test", 'password' => self::PASSWORD]);
        $user->forceFill(['is_active' => $active])->save();
        $user->assignRole($role);

        if ($twoFactor) {
            $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        }

        // Reload so every column is present, exactly as when the app loads a signed-in user.
        return $user->fresh();
    }

    private function login(string $email, string $password = self::PASSWORD)
    {
        return $this->postJson('/api/v1/auth/login', ['email' => $email, 'password' => $password]);
    }

    public function test_active_admin_can_sign_in_and_it_is_logged(): void
    {
        $user = $this->admin();

        $this->login($user->email)->assertOk()->assertJson(['two_factor' => false]);

        $this->assertAuthenticatedAs($user);
        $this->assertNotNull($user->fresh()->last_login_at);
        $this->assertDatabaseHas('activity_logs', ['action' => 'login', 'user_id' => $user->id]);
    }

    public function test_wrong_password_is_rejected_and_logged_without_the_password(): void
    {
        $user = $this->admin();

        $this->login($user->email, 'wrong-password')->assertUnprocessable();

        $this->assertGuest();
        $log = ActivityLog::where('action', 'login_failed')->firstOrFail();
        $this->assertSame(['email' => $user->email], $log->properties);
    }

    public function test_deactivated_admin_cannot_sign_in(): void
    {
        $user = $this->admin(active: false);

        $this->login($user->email)->assertUnprocessable();
        $this->assertGuest();
    }

    public function test_login_is_throttled_after_five_attempts(): void
    {
        $user = $this->admin();

        for ($i = 0; $i < 5; $i++) {
            $this->login($user->email, 'wrong')->assertUnprocessable();
        }

        $this->login($user->email)->assertStatus(429);
    }

    public function test_admin_with_2fa_must_complete_the_challenge(): void
    {
        $user = $this->admin(twoFactor: true);

        $this->login($user->email)->assertOk()->assertJson(['two_factor' => true]);
        $this->assertGuest();
    }

    public function test_public_registration_does_not_exist(): void
    {
        $this->postJson('/api/v1/auth/register', [
            'name' => 'Hacker', 'email' => 'h@x.test', 'password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD,
        ])->assertNotFound();

        $this->assertSame(0, User::count());
    }

    public function test_admin_api_requires_authentication(): void
    {
        $this->getJson('/api/v1/admin/me')->assertUnauthorized();
        $this->getJson('/api/v1/admin/activity-logs')->assertUnauthorized();
    }

    public function test_super_admin_must_enable_2fa_before_using_the_admin_api(): void
    {
        $this->actingAs($this->admin());

        $this->getJson('/api/v1/admin/me')->assertOk()->assertJsonPath('data.two_factor_required', true);
        $this->getJson('/api/v1/admin/activity-logs')->assertForbidden()->assertJsonPath('code', 'two_factor_required');
    }

    public function test_super_admin_with_2fa_can_read_activity_logs(): void
    {
        $this->actingAs($this->admin(twoFactor: true));

        $this->getJson('/api/v1/admin/activity-logs')->assertOk()->assertJsonStructure(['data', 'meta' => ['total']]);
    }

    public function test_permissions_are_enforced_on_the_server(): void
    {
        $this->actingAs($this->admin('content_manager'));

        $this->getJson('/api/v1/admin/activity-logs')->assertForbidden()->assertJsonMissingPath('code');
    }

    public function test_admin_deactivated_mid_session_is_signed_out(): void
    {
        $user = $this->admin(twoFactor: true);
        $this->actingAs($user);
        $user->forceFill(['is_active' => false])->save();

        $this->getJson('/api/v1/admin/me')->assertForbidden();
        // The browser session (web guard, which Sanctum reads) is signed out.
        $this->assertGuest('web');
    }

    public function test_me_endpoint_never_exposes_secrets(): void
    {
        $this->actingAs($this->admin(twoFactor: true));

        $json = $this->getJson('/api/v1/admin/me')->assertOk()->getContent();

        foreach (['password', 'two_factor_secret', 'recovery', 'remember_token'] as $secret) {
            $this->assertStringNotContainsString($secret, $json);
        }
    }
}
