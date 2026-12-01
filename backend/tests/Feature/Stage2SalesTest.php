<?php

namespace Tests\Feature;

use App\Mail\BookingConfirmation;
use App\Mail\BookingStaffNotice;
use App\Mail\FollowUpReminder;
use App\Models\Booking;
use App\Models\Lead;
use App\Models\Media;
use App\Models\Product;
use App\Models\User;
use App\Services\Submissions\SpamGuard;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/** Sales pipeline, demo booking calendar, brochures, pricing plans and the product finder. */
class Stage2SalesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Mail::fake();
        Storage::fake('public');
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
        // Monday 7 Dec 2026, 08:00 local time.
        $this->travelTo(CarbonImmutable::parse('2026-12-07 08:00', config('app.timezone')));
        Product::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
    }

    private function actingAsRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);
        $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        $this->actingAs($user = $user->fresh());

        return $user;
    }

    private function visitor(array $extra = []): array
    {
        $this->travel(-10)->seconds();
        $token = SpamGuard::issueToken();
        $this->travel(10)->seconds();

        return $extra + ['name' => 'Kamal Silva', 'email' => 'kamal@shop.lk', 'phone' => '0771234567', 'company' => 'Silva Stores', 'consent' => true, 'form_token' => $token, 'website' => ''];
    }

    /* ---------------- Leads ---------------- */

    public function test_requests_from_the_same_person_join_one_open_lead(): void
    {
        $this->postJson('/api/v1/contact', $this->visitor(['message' => 'Please call me about a POS system.']))->assertCreated();
        $this->postJson('/api/v1/quote-requests', $this->visitor(['email' => 'KAMAL@shop.lk', 'description' => 'Quote for two counters please.', 'product' => 'supermarket-pos']))->assertCreated();

        $this->assertSame(1, Lead::count());
        $lead = Lead::first();
        $this->assertSame('enquiry', $lead->source);
        $this->assertSame(Product::where('slug', 'supermarket-pos')->value('id'), $lead->product_id);

        // A closed lead is not reopened: a new request starts a new lead.
        $lead->update(['stage' => 'won']);
        $this->postJson('/api/v1/contact', $this->visitor(['message' => 'We want to add another branch.']))->assertCreated();
        $this->assertSame(2, Lead::count());
    }

    public function test_pipeline_board_updates_and_permissions(): void
    {
        $this->postJson('/api/v1/contact', $this->visitor(['message' => 'Please call me about a POS system.']))->assertCreated();
        $id = Lead::value('id');

        $this->actingAsRole('hr_manager');
        $this->getJson('/api/v1/admin/leads')->assertForbidden();

        $this->actingAsRole('marketing_manager');
        $this->getJson('/api/v1/admin/leads')->assertOk()->assertJsonPath('data.0.name', 'Kamal Silva')->assertJsonPath('totals.open', 1);
        $this->patchJson("/api/v1/admin/leads/{$id}", ['stage' => 'proposal', 'value' => 450000, 'follow_up_at' => '2026-12-07'])
            ->assertOk()->assertJsonPath('data.stage', 'proposal')->assertJsonPath('data.value', 450000)
            ->assertJsonPath('data.timeline.0.kind', 'enquiry');
        $this->patchJson("/api/v1/admin/leads/{$id}", ['stage' => 'maybe'])->assertUnprocessable();
        $this->postJson("/api/v1/admin/leads/{$id}/notes", ['body' => '<b>Called</b>, wants a visit'])->assertOk()->assertJsonPath('data.notes.0.body', 'Called, wants a visit');
        $this->assertDatabaseHas('activity_logs', ['action' => 'lead_stage_changed']);

        // Morning reminder goes out once.
        $this->artisan('app:send-follow-up-reminders')->assertSuccessful();
        Mail::assertSent(FollowUpReminder::class, 1);
        $this->artisan('app:send-follow-up-reminders')->assertSuccessful();
        Mail::assertSent(FollowUpReminder::class, 1);
    }

    /* ---------------- Booking calendar ---------------- */

    public function test_calendar_respects_working_days_notice_and_existing_bookings(): void
    {
        $days = $this->getJson('/api/v1/booking/slots')->assertOk()->json('data.days');

        // 24 hours' notice: Monday is gone, Tuesday 09:00 is the first slot; weekends are never offered.
        $this->assertSame('2026-12-08', $days[0]['date']);
        $this->assertSame('09:00', $days[0]['slots'][0]);
        $this->assertNotContains('2026-12-12', array_column($days, 'date'));

        $this->postJson('/api/v1/bookings', $this->visitor(['date' => '2026-12-08', 'time' => '09:00', 'mode' => 'online', 'product' => 'erp']))
            ->assertCreated()->assertJsonPath('data.starts_at', '2026-12-08T09:00:00+05:30'); // Sri Lanka time

        $days = $this->getJson('/api/v1/booking/slots')->json('data.days');
        $this->assertNotContains('09:00', $days[0]['slots']);

        // The same slot cannot be booked twice, and closed times are rejected.
        $this->postJson('/api/v1/bookings', $this->visitor(['email' => 'other@x.lk', 'date' => '2026-12-08', 'time' => '09:00', 'mode' => 'phone']))
            ->assertUnprocessable()->assertJsonValidationErrors('time');
        $this->postJson('/api/v1/bookings', $this->visitor(['email' => 'other@x.lk', 'date' => '2026-12-12', 'time' => '10:00', 'mode' => 'phone']))
            ->assertUnprocessable();

        Mail::assertQueued(BookingConfirmation::class);
        Mail::assertQueued(BookingStaffNotice::class);
        $this->assertSame('demo', Lead::first()->stage);
    }

    public function test_customer_can_view_and_cancel_with_their_private_link(): void
    {
        $token = $this->postJson('/api/v1/bookings', $this->visitor(['date' => '2026-12-09', 'time' => '14:00', 'mode' => 'onsite']))->json('data.token');

        $this->getJson("/api/v1/bookings/{$token}")->assertOk()->assertJsonPath('data.can_cancel', true)->assertJsonMissingPath('data.email');
        $this->postJson("/api/v1/bookings/{$token}/cancel")->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->getJson('/api/v1/bookings/'.str_repeat('a', 40))->assertNotFound();

        // The slot is free again.
        $days = collect($this->getJson('/api/v1/booking/slots')->json('data.days'))->keyBy('date');
        $this->assertContains('14:00', $days['2026-12-09']['slots']);

        $this->actingAsRole('administrator');
        $this->getJson('/api/v1/admin/bookings?when=cancelled')->assertOk()->assertJsonPath('data.0.name', 'Kamal Silva');
    }

    public function test_booking_can_be_switched_off(): void
    {
        $this->actingAsRole('administrator');
        $settings = $this->getJson('/api/v1/admin/settings')->json('data');
        $body = [];
        foreach ($settings as $key => $value) {
            [$g, $n] = explode('.', $key, 2);
            $body[$g][$n] = $value;
        }
        $body['booking']['end'] = '08:00';
        $this->putJson('/api/v1/admin/settings', $body)->assertUnprocessable()->assertJsonValidationErrors('booking.end');
        $body['booking']['end'] = '17:00';
        $body['booking']['enabled'] = false;
        $this->putJson('/api/v1/admin/settings', $body)->assertOk();

        $this->getJson('/api/v1/booking/slots')->assertOk()->assertJsonPath('data.enabled', false)->assertJsonPath('data.days', []);
        $this->postJson('/api/v1/bookings', $this->visitor(['date' => '2026-12-08', 'time' => '09:00', 'mode' => 'online']))->assertNotFound();
    }

    /* ---------------- Brochures & pricing ---------------- */

    public function test_brochure_download_needs_contact_details_and_creates_a_lead(): void
    {
        $product = Product::where('slug', 'erp')->first();
        $this->postJson('/api/v1/products/erp/brochure', $this->visitor())->assertNotFound();

        $pdf = Media::create(['disk' => 'public', 'directory' => 'media', 'filename' => 'erp.pdf', 'original_name' => 'ERP.pdf', 'mime_type' => 'application/pdf', 'extension' => 'pdf', 'size' => 100]);
        $product->update(['brochure_id' => $pdf->id]);

        $this->getJson('/api/v1/products/erp')->assertOk()->assertJsonPath('data.has_brochure', true);
        $this->postJson('/api/v1/products/erp/brochure', $this->visitor(['consent' => false]))->assertUnprocessable();
        $this->postJson('/api/v1/products/erp/brochure', $this->visitor())->assertCreated()->assertJsonPath('data.name', 'erp-system-brochure.pdf');

        $this->assertSame('brochure', Lead::first()->source);
    }

    public function test_only_a_pdf_can_be_a_brochure(): void
    {
        $this->actingAsRole('content_manager');
        $image = Media::create(['disk' => 'public', 'directory' => 'media', 'filename' => 'x.jpg', 'original_name' => 'x.jpg', 'mime_type' => 'image/jpeg', 'extension' => 'jpg', 'size' => 100]);
        $id = Product::where('slug', 'erp')->value('id');
        $current = $this->getJson("/api/v1/admin/content/products/{$id}")->assertOk()->json('data');

        $this->putJson("/api/v1/admin/content/products/{$id}", ['brochure_id' => $image->id] + $current)->assertUnprocessable()->assertJsonValidationErrors('brochure_id');
    }

    public function test_pricing_plans_are_managed_in_the_admin_and_shown_publicly(): void
    {
        $this->actingAsRole('content_manager');
        $productId = Product::where('slug', 'bizos')->value('id');
        $this->postJson('/api/v1/admin/collections/plans', [
            'product_id' => $productId, 'name' => ['en' => 'Starter'], 'price_label' => ['en' => 'LKR 4,500'], 'period' => 'month',
            'features' => ['en' => "Daily sales\n\n1 branch"], 'is_highlighted' => true, 'is_visible' => true,
        ])->assertCreated();
        $this->postJson('/api/v1/admin/collections/plans', ['product_id' => $productId, 'name' => ['en' => 'Hidden'], 'is_visible' => false])->assertCreated();

        $this->getJson('/api/v1/plans')->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.product.slug', 'bizos')
            ->assertJsonCount(1, 'data.0.plans')
            ->assertJsonPath('data.0.plans.0.features', ['Daily sales', '1 branch']);
        $this->getJson('/api/v1/products/bizos')->assertJsonPath('data.plans.0.price', 'LKR 4,500');
    }

    /* ---------------- Product finder ---------------- */

    public function test_quiz_questions_are_edited_and_checked(): void
    {
        $this->getJson('/api/v1/settings')->assertOk();
        $this->actingAsRole('content_manager');
        $this->getJson('/api/v1/admin/quiz')->assertOk()->assertJsonCount(3, 'data');

        $this->putJson('/api/v1/admin/quiz', ['questions' => [
            ['question' => 'Shop type?', 'answers' => [['label' => 'Gym', 'products' => ['no-such-product']], ['label' => 'Shop', 'products' => ['retail-pos']]]],
        ]])->assertUnprocessable();

        $this->putJson('/api/v1/admin/quiz', ['questions' => [
            ['question' => 'Shop type?', 'answers' => [['label' => 'Gym', 'products' => ['gym-management']], ['label' => 'Shop', 'products' => ['retail-pos', 'retail-pos']]]],
        ]])->assertOk()->assertJsonPath('data.0.answers.1.products', ['retail-pos']);

        $public = $this->getJson('/api/v1/settings')->json('data');
        $this->assertSame('Shop type?', $public['quiz.questions'][0]['question']);
    }
}
