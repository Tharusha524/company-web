<?php

namespace Tests\Feature;

use App\Mail\MonthlyReportMail;
use App\Mail\PortalNotice;
use App\Models\Customer;
use App\Models\Lead;
use App\Models\Product;
use App\Models\Quotation;
use App\Models\Referral;
use App\Models\SiteSetting;
use App\Models\Ticket;
use App\Models\User;
use App\Services\Submissions\SpamGuard;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** Quotations, recommendations, calculators, ad results, Google rating, renewals, ratings and the monthly report. */
class GrowthSalesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Mail::fake();
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
        $this->travelTo(CarbonImmutable::parse('2026-12-07 08:00', config('app.timezone')));
        Product::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
        SiteSetting::where('key', 'notifications.enquiry_recipients')->first()->update(['value' => ['sales@dio.test']]);
    }

    private function staff(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);
        $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        $this->app['auth']->forgetGuards();
        $this->flushSession();
        $this->actingAs($user = $user->fresh(), 'web');

        return $user;
    }

    private function customer(): Customer
    {
        return Customer::create(['company' => 'Silva Stores', 'name' => 'Kamal Silva', 'email' => 'owner@silva.lk', 'phone' => '0771234567', 'password' => 'Portal-pass-123', 'is_active' => true]);
    }

    private function asCustomer(Customer $c): void
    {
        $this->app['auth']->forgetGuards();
        $this->flushSession();
        $this->actingAs($c->fresh(), 'customer');
    }

    private function visitor(array $extra = []): array
    {
        $this->travel(-10)->seconds();
        $token = SpamGuard::issueToken();
        $this->travel(10)->seconds();

        return $extra + ['name' => 'Kamal Silva', 'email' => 'kamal@shop.lk', 'phone' => '0771234567', 'company' => 'Silva Stores', 'consent' => true, 'form_token' => $token, 'website' => ''];
    }

    private function quotation(array $extra = []): array
    {
        return $extra + ['name' => 'Nimal Perera', 'email' => 'nimal@perera.lk', 'phone' => '0712345678', 'company' => 'Perera Mart', 'title' => 'POS for two counters', 'currency' => 'LKR', 'valid_until' => '2026-12-31',
            'items' => [['description' => 'POS licence', 'quantity' => 2, 'unit_price' => 50000], ['description' => 'Training', 'quantity' => 1, 'unit_price' => 10000.50]], 'amount' => 1];
    }

    /* ---------------- Quotations ---------------- */

    public function test_quotation_is_sent_opened_and_accepted_online(): void
    {
        $this->staff('hr_manager');
        $this->getJson('/api/v1/admin/quotations')->assertForbidden();

        $this->staff('marketing_manager');
        $q = $this->postJson('/api/v1/admin/quotations', $this->quotation())->assertCreated()
            ->assertJsonPath('data.number', 'Q-2026-0001')->assertJsonPath('data.amount', 110000.5)->assertJsonPath('data.url', null)->json('data');
        $token = Quotation::value('token');
        $this->getJson("/api/v1/quotations/{$token}")->assertNotFound(); // a draft is not public

        $this->postJson("/api/v1/admin/quotations/{$q['id']}/send")->assertOk()->assertJsonPath('data.status', 'sent');
        Mail::assertQueued(PortalNotice::class, fn ($m) => $m->hasTo('nimal@perera.lk') && str_contains($m->buttonUrl, "/quotation/{$token}"));
        $lead = Lead::sole();
        $this->assertSame(['proposal', 'quotation', 110000.5], [$lead->stage, $lead->source, (float) $lead->value]);
        $this->putJson("/api/v1/admin/quotations/{$q['id']}", $this->quotation())->assertUnprocessable();

        $this->getJson("/api/v1/quotations/{$token}?preview=1")->assertOk();
        $this->assertSame(0, Quotation::value('view_count'));
        $this->getJson("/api/v1/quotations/{$token}")->assertOk()->assertJsonPath('data.status', 'sent')->assertJsonMissingPath('data.email');
        $this->assertSame(1, Quotation::value('view_count'));

        $this->postJson("/api/v1/quotations/{$token}/accept", ['name' => 'Nimal'])->assertUnprocessable();
        $this->postJson("/api/v1/quotations/{$token}/accept", ['name' => 'Nimal Perera', 'agree' => true])->assertOk()->assertJsonPath('data.status', 'accepted');
        $this->postJson("/api/v1/quotations/{$token}/decline", [])->assertUnprocessable();
        $this->assertSame('won', $lead->fresh()->stage);
        $this->assertNotNull($lead->fresh()->won_at);
        Mail::assertQueued(PortalNotice::class, fn ($m) => $m->hasTo('sales@dio.test') && str_contains($m->subjectLine, 'accepted'));
        $this->getJson("/api/v1/admin/leads/{$lead->id}")->assertOk()->assertJsonPath('data.timeline.0.kind', 'quotation');
    }

    public function test_quotation_can_be_declined_and_expires(): void
    {
        $this->staff('marketing_manager');
        $a = $this->postJson('/api/v1/admin/quotations', $this->quotation())->json('data.id');
        $b = $this->postJson('/api/v1/admin/quotations', $this->quotation(['valid_until' => '2026-12-08']))->assertJsonPath('data.number', 'Q-2026-0002')->json('data.id');
        $this->postJson("/api/v1/admin/quotations/{$a}/send")->assertOk();
        $this->postJson("/api/v1/admin/quotations/{$b}/send")->assertOk();
        $this->assertSame(1, Lead::count());

        $this->postJson('/api/v1/quotations/'.Quotation::find($a)->token.'/decline', ['reason' => 'Too <b>expensive</b>'])->assertOk()->assertJsonPath('data.status', 'declined');
        $this->assertSame('Too expensive', Quotation::find($a)->decline_reason);
        $this->assertSame('proposal', Lead::sole()->stage);

        $this->travelTo(CarbonImmutable::parse('2026-12-08 22:00', config('app.timezone')));
        $this->getJson('/api/v1/quotations/'.Quotation::find($b)->token)->assertJsonPath('data.status', 'sent'); // last day still counts
        $this->travelTo(CarbonImmutable::parse('2026-12-09 00:01', config('app.timezone')));
        $this->getJson('/api/v1/quotations/'.Quotation::find($b)->token)->assertJsonPath('data.status', 'expired');
        $this->postJson('/api/v1/quotations/'.Quotation::find($b)->token.'/accept', ['name' => 'Nimal Perera', 'agree' => true])->assertUnprocessable();

        $this->postJson("/api/v1/admin/quotations/{$b}/copy")->assertCreated()->assertJsonPath('data.status', 'draft')->assertJsonPath('data.number', 'Q-2026-0003');
    }

    /* ---------------- Recommendations ---------------- */

    public function test_public_recommendation_creates_lead_even_without_friend_email(): void
    {
        $form = ['friend_name' => 'Sunil Fernando', 'friend_phone' => '0765554443', 'friend_company' => 'Sunil Gym', 'product' => 'gym-management', 'friend_agreed' => true];
        $this->postJson('/api/v1/referrals', $this->visitor(['friend_agreed' => false] + $form))->assertUnprocessable()->assertJsonValidationErrors('friend_agreed');
        $this->postJson('/api/v1/referrals', $this->visitor($form))->assertCreated();

        $lead = Lead::sole();
        $this->assertSame(['Sunil Fernando', null, 'referral'], [$lead->name, $lead->email, $lead->source]);
        $r = Referral::sole();
        $this->assertSame('Kamal Silva', $r->referrer_name);

        $this->staff('marketing_manager');
        $this->getJson('/api/v1/admin/referrals')->assertOk()->assertJsonPath('data.0.progress', 'waiting');
        $lead->update(['stage' => 'won']);
        $this->getJson('/api/v1/admin/referrals')->assertJsonPath('data.0.progress', 'won')->assertJsonPath('totals.reward_due', 1);
        $this->patchJson("/api/v1/admin/referrals/{$r->id}", ['reward_status' => 'given', 'reward_note' => 'Gift voucher'])->assertOk()->assertJsonPath('data.progress', 'rewarded');
    }

    public function test_portal_customer_shares_a_personal_link(): void
    {
        $c = $this->customer();
        $this->asCustomer($c);
        $link = $this->getJson('/api/v1/portal/referrals')->assertOk()->json('data.link');
        $code = basename($link);
        $this->postJson('/api/v1/portal/referrals', ['friend_name' => 'Ajith', 'friend_phone' => '0711112223', 'friend_agreed' => true])->assertCreated()->assertJsonPath('data.items.0.name', 'Ajith');

        $this->getJson("/api/v1/invites/{$code}")->assertOk()->assertExactJson(['data' => ['company' => 'Silva Stores']]);
        $this->getJson('/api/v1/invites/zzzzzzzz')->assertNotFound();
        $this->postJson("/api/v1/invites/{$code}", $this->visitor(['name' => 'Ruwan', 'email' => 'ruwan@x.lk', 'phone' => '0723334445']))->assertCreated();
        $this->assertSame(2, $c->referrals()->count());

        SiteSetting::where('key', 'referrals.enabled')->first()->update(['value' => false]);
        $this->getJson("/api/v1/invites/{$code}")->assertNotFound();
        $this->getJson('/api/v1/portal/referrals')->assertNotFound();
    }

    /* ---------------- Calculators ---------------- */

    public function test_calculators_are_hidden_until_staff_switch_them_on(): void
    {
        $this->getJson('/api/v1/calculators')->assertOk()->assertExactJson(['data' => ['price' => null, 'savings' => null]]);
        $this->getJson('/api/v1/settings')->assertJsonPath('data.features.price_calculator', false)->assertJsonMissing(['calculator.price']);

        $this->staff('marketing_manager');
        $this->getJson('/api/v1/admin/calculators')->assertForbidden();
        $this->staff('content_manager');
        $data = $this->getJson('/api/v1/admin/calculators')->assertOk()->json('data');
        $data['price']['enabled'] = true;
        $this->putJson('/api/v1/admin/calculators', ['price' => ['range_percent' => 10, 'items' => []] + $data['price'], 'savings' => $data['savings']])->assertUnprocessable()->assertJsonValidationErrors('price.items');

        $data['price']['range_percent'] = 10;
        $data['price']['items'] = [['product' => 'supermarket-pos', 'base' => 50000, 'period' => 'once', 'units' => [['label' => 'Counters', 'price' => 10000, 'included' => 1, 'max' => 20]], 'extras' => [['label' => 'Training', 'price' => 5000]]]];
        $data['savings']['enabled'] = true;
        $this->putJson('/api/v1/admin/calculators', $data)->assertOk();
        $this->getJson('/api/v1/calculators')->assertJsonPath('data.price.items.0.product.slug', 'supermarket-pos')->assertJsonPath('data.price.items.0.base', 50000)->assertJsonCount(3, 'data.savings.items');
        $this->getJson('/api/v1/settings')->assertJsonPath('data.features.price_calculator', true);
    }

    /* ---------------- Advertising results ---------------- */

    public function test_ad_source_is_counted_and_follows_the_lead(): void
    {
        $ua = ['HTTP_USER_AGENT' => 'Mozilla/5.0 Chrome/120'];
        $ad = 'utm_source=FB&utm_medium=paid&utm_campaign=New+Year';
        $this->call('POST', '/api/v1/track', server: $ua, content: json_encode(['path' => '/', 'campaign' => $ad]))->assertNoContent();
        $this->call('POST', '/api/v1/track', server: $ua, content: json_encode(['path' => '/products', 'campaign' => ['x']]))->assertNoContent();
        $this->assertSame(1, (int) DB::table('analytics_campaigns')->sum('visits'));

        $this->postJson('/api/v1/contact', $this->visitor(['message' => 'Please call me about a POS system.', 'campaign' => $ad]))->assertCreated();
        Lead::sole()->update(['stage' => 'won', 'value' => 80000]);

        $this->staff('marketing_manager');
        $this->getJson('/api/v1/admin/ads?days=30')->assertOk()->assertJsonCount(1, 'data.rows')
            ->assertJsonPath('data.rows.0', ['leads' => 1, 'won' => 1, 'value' => 80000, 'source' => 'facebook', 'campaign' => 'new year', 'visits' => 1]);
    }

    /* ---------------- Google rating ---------------- */

    public function test_google_rating_is_off_without_keys_and_cached_with_keys(): void
    {
        Http::preventStrayRequests();
        $this->getJson('/api/v1/google-reviews')->assertOk()->assertExactJson(['data' => null]);

        config(['services.google_places.key' => 'k', 'services.google_places.place_id' => 'p']);
        Http::fake(['places.googleapis.com/*' => Http::response(['rating' => 4.8, 'userRatingCount' => 27, 'googleMapsUri' => 'https://maps.google.com/x', 'reviews' => [
            ['rating' => 5, 'originalText' => ['text' => 'Great support'], 'relativePublishTimeDescription' => 'a week ago', 'authorAttribution' => ['displayName' => 'Saman', 'uri' => 'javascript:alert(1)']],
        ]])]);
        $this->getJson('/api/v1/google-reviews')->assertJsonPath('data.rating', 4.8)->assertJsonPath('data.reviews.0.author_url', null);
        $this->getJson('/api/v1/google-reviews')->assertJsonPath('data.count', 27);
        Http::assertSentCount(1);
    }

    /* ---------------- Renewals, ratings, monthly report ---------------- */

    public function test_renewal_reminders_go_out_once_per_step(): void
    {
        $c = $this->customer();
        $s = $c->systems()->create(['name' => 'DIO POS', 'plan' => 'Standard', 'status' => 'active', 'renews_on' => '2027-01-05']);
        $c->systems()->create(['name' => 'Later', 'status' => 'active', 'renews_on' => '2027-06-01']);
        $mine = fn ($m) => $m->hasTo('owner@silva.lk');

        $this->artisan('app:send-renewal-reminders')->assertSuccessful();
        $this->artisan('app:send-renewal-reminders')->assertSuccessful();
        Mail::assertQueued(PortalNotice::class, 2); // one to the customer, one list to staff
        $this->assertSame(1, Mail::queued(PortalNotice::class, $mine)->count());

        $this->travelTo(CarbonImmutable::parse('2027-01-04 08:30', config('app.timezone')));
        $this->artisan('app:send-renewal-reminders')->assertSuccessful();
        $this->assertSame(2, Mail::queued(PortalNotice::class, $mine)->count());
        $this->assertStringContainsString('tomorrow', Mail::queued(PortalNotice::class, $mine)->last()->subjectLine);

        $s->refresh()->update(['renews_on' => '2028-01-05']);
        $this->assertNull($s->fresh()->renewal_notice_days);
    }

    public function test_customer_rates_a_closed_ticket(): void
    {
        $c = $this->customer();
        $t = Ticket::create(['customer_id' => $c->id, 'subject' => 'Printer problem', 'priority' => 'normal', 'status' => 'answered', 'last_reply_at' => now()]);
        $this->asCustomer($c);
        $this->postJson("/api/v1/portal/tickets/{$t->id}/rate", ['rating' => 5])->assertUnprocessable();

        $this->staff('support_manager');
        $this->patchJson("/api/v1/admin/tickets/{$t->id}", ['status' => 'closed'])->assertOk();
        Mail::assertQueued(PortalNotice::class, fn ($m) => $m->hasTo('owner@silva.lk') && str_contains($m->subjectLine, 'How did we do'));

        $this->asCustomer($c);
        $this->postJson("/api/v1/portal/tickets/{$t->id}/rate", ['rating' => 6])->assertUnprocessable();
        $this->postJson("/api/v1/portal/tickets/{$t->id}/rate", ['rating' => 2, 'comment' => 'Too slow'])->assertOk()->assertJsonPath('data.rating', 2);
        Mail::assertQueued(PortalNotice::class, fn ($m) => str_contains($m->subjectLine, 'Low rating'));

        $this->staff('support_manager');
        $this->getJson('/api/v1/admin/tickets?status=all')->assertJsonPath('rating.average', 2)->assertJsonPath('rating.count', 1)->assertJsonPath('data.0.rating', 2);
    }

    public function test_monthly_report(): void
    {
        DB::table('analytics_daily')->insert(['date' => '2026-11-10', 'views' => 90, 'visitors' => 40, 'mobile_views' => 10]);
        $this->artisan('app:send-monthly-report')->assertSuccessful();
        Mail::assertSent(MonthlyReportMail::class, fn ($m) => $m->hasTo('sales@dio.test') && $m->report['month'] === 'November 2026' && $m->report['now']['visitors'] === 40);
        $html = Mail::sent(MonthlyReportMail::class)->first()->render();
        $this->assertStringContainsString('Website visitors', $html);
        $this->assertMatchesRegularExpression('/<strong[^>]*>40<\/strong>/', $html);

        $me = $this->staff('marketing_manager');
        $this->postJson('/api/v1/admin/analytics/report')->assertOk();
        Mail::assertSent(MonthlyReportMail::class, fn ($m) => $m->hasTo($me->email));

        SiteSetting::where('key', 'reports.monthly_enabled')->first()->update(['value' => false]);
        $this->artisan('app:send-monthly-report')->assertSuccessful();
        Mail::assertSent(MonthlyReportMail::class, 2);
    }
}
