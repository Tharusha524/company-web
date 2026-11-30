<?php

namespace Tests\Feature;

use App\Mail\SubmissionConfirmation;
use App\Models\SiteSetting;
use App\Models\User;
use App\Services\Submissions\SpamGuard;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** WhatsApp/SMS/auto-reply settings, visitor statistics and backups. */
class Stage1FeaturesTest extends TestCase
{
    use RefreshDatabase;

    private const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140 Safari/537.36';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
    }

    private function actingAsRole(string $role): User
    {
        $user = User::factory()->create(['password' => 'Secret-pass-123']);
        $user->assignRole($role);
        $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        $this->actingAs($user = $user->fresh());

        return $user;
    }

    private function track(string $path, array $headers = [], ?string $referrer = null): void
    {
        $this->call('POST', '/api/v1/track', [], [], [], $this->transformHeadersToServerVars($headers + ['User-Agent' => self::BROWSER, 'Content-Type' => 'text/plain']), json_encode(['path' => $path, 'referrer' => $referrer]))
            ->assertNoContent();
    }

    private function contact(): array
    {
        $this->travel(-10)->seconds();
        $token = SpamGuard::issueToken();
        $this->travelBack();

        return ['name' => 'Nimal Perera', 'email' => 'nimal@example.lk', 'phone' => '+94 77 123 4567', 'message' => 'We need a POS system for our supermarket.', 'consent' => true, 'form_token' => $token, 'website' => ''];
    }

    /* ---------------- Visitor statistics ---------------- */

    public function test_page_views_are_counted_anonymously_with_unique_visitors_and_sources(): void
    {
        $this->track('/', [], 'https://www.google.com/search?q=pos');
        $this->track('/products/erp/');
        $this->track('/products/erp');
        $this->track('/', ['User-Agent' => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile Safari']);

        $day = DB::table('analytics_daily')->first();
        $this->assertSame(4, (int) $day->views);
        $this->assertSame(2, (int) $day->visitors);
        $this->assertSame(1, (int) $day->mobile_views);
        $this->assertSame(2, (int) DB::table('analytics_pages')->where('path', '/products/erp')->value('views'));
        $this->assertSame(1, (int) DB::table('analytics_sources')->where('source', 'google.com')->value('views'));
        // Nothing that identifies a person is stored.
        $this->assertSame(40, strlen(DB::table('analytics_visitors')->value('hash')));
    }

    public function test_bots_admin_pages_bad_paths_do_not_track_and_disabled_stats_are_ignored(): void
    {
        $this->track('/', ['User-Agent' => 'Googlebot/2.1 (+http://www.google.com/bot.html)']);
        $this->track('/admin/settings');
        $this->track('javascript:alert(1)');
        $this->track('/', ['DNT' => '1']);
        $this->assertSame(0, DB::table('analytics_daily')->count());

        SiteSetting::where('key', 'analytics.enabled')->first()->update(['value' => false]);
        $this->track('/');
        $this->assertSame(0, DB::table('analytics_daily')->count());
    }

    public function test_statistics_page_needs_permission_and_reports_conversion(): void
    {
        $this->track('/');
        $this->track('/contact');
        $this->postJson('/api/v1/contact', $this->contact())->assertCreated();

        $this->actingAsRole('hr_manager');
        $this->getJson('/api/v1/admin/analytics')->assertForbidden();

        $this->actingAsRole('marketing_manager');
        $this->getJson('/api/v1/admin/analytics?days=7')->assertOk()
            ->assertJsonPath('data.days', 7)
            ->assertJsonPath('data.totals.visitors', 1)
            ->assertJsonPath('data.totals.views', 2)
            ->assertJsonPath('data.totals.leads', 1)
            ->assertJsonPath('data.totals.conversion', 100)
            ->assertJsonCount(7, 'data.series')
            ->assertJsonPath('data.pages.0.views', 1);
    }

    /* ---------------- SMS alerts & auto-reply ---------------- */

    public function test_sms_alert_is_sent_to_staff_only_when_switched_on(): void
    {
        config(['services.sms.driver' => 'notifylk', 'services.sms.notifylk' => ['user_id' => '1', 'api_key' => 'k', 'sender_id' => 'DIO']]);
        Http::fake(['app.notify.lk/*' => Http::response(['status' => 'success'])]);
        Mail::fake();

        $this->postJson('/api/v1/contact', $this->contact())->assertCreated();
        Http::assertNothingSent();

        SiteSetting::where('key', 'sms.enabled')->first()->update(['value' => true]);
        SiteSetting::where('key', 'sms.recipients')->first()->update(['value' => ['077 791 2897']]);
        $this->postJson('/api/v1/contact', $this->contact() + ['email' => 'other@example.lk'])->assertCreated();

        Http::assertSent(fn ($request) => $request['to'] === '94777912897' && str_contains($request['message'], 'Nimal Perera'));
    }

    public function test_auto_reply_uses_the_wording_set_in_the_admin(): void
    {
        Mail::fake();
        SiteSetting::where('key', 'emails.reply_message')->first()->update(['value' => ['en' => 'Thanks! We will call you within one working day.']]);

        $this->postJson('/api/v1/contact', $this->contact())->assertCreated();

        Mail::assertSent(SubmissionConfirmation::class, fn ($mail) => str_contains($mail->render(), 'within one working day'));
    }

    public function test_new_settings_are_saved_and_validated(): void
    {
        $this->actingAsRole('administrator');
        $current = $this->getJson('/api/v1/admin/settings')->assertOk()->assertJsonPath('meta.sms_configured', false)->json('data');

        $body = [];
        foreach ($current as $key => $value) {
            [$group, $name] = explode('.', $key, 2);
            $body[$group][$name] = $value;
        }
        $body['whatsapp']['enabled'] = false;
        $body['sms']['recipients'] = ['not a phone'];
        $this->putJson('/api/v1/admin/settings', $body)->assertUnprocessable()->assertJsonValidationErrors('sms.recipients.0');

        $body['sms']['recipients'] = ['+94 77 791 2897'];
        $saved = $this->putJson('/api/v1/admin/settings', $body)->assertOk()->json('data');
        $this->assertFalse($saved['whatsapp.enabled']);
        $this->assertSame(['+94 77 791 2897'], $saved['sms.recipients']);
        $public = $this->getJson('/api/v1/settings')->assertOk()->json('data');
        $this->assertFalse($public['whatsapp.enabled']);
        $this->assertArrayNotHasKey('sms.recipients', $public);
    }

    /* ---------------- Backups ---------------- */

    public function test_only_the_super_admin_can_download_a_backup_and_must_confirm_the_password(): void
    {
        $this->actingAsRole('administrator');
        $this->postJson('/api/v1/admin/backups/database', ['password' => 'Secret-pass-123'])->assertForbidden();

        $this->actingAsRole('super_admin');
        $this->postJson('/api/v1/admin/backups/database', ['password' => 'wrong'])->assertUnprocessable()->assertJsonValidationErrors('password');

        $response = $this->postJson('/api/v1/admin/backups/database', ['password' => 'Secret-pass-123'])->assertOk();
        $file = $response->baseResponse->getFile()->getPathname();
        $sql = gzdecode(file_get_contents($file));
        $this->assertStringContainsString('CREATE TABLE', $sql);
        $this->assertStringContainsString('INSERT INTO "site_settings"', $sql);
        $this->assertDatabaseHas('activity_logs', ['action' => 'backup_downloaded']);
    }
}
