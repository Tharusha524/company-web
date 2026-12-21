<?php

namespace Tests\Feature;

use App\Console\Commands\ExportStarterContent;
use App\Mail\NewsletterMail;
use App\Mail\PortalNotice;
use App\Mail\WebinarNotice;
use App\Models\HelpArticle;
use App\Models\Lead;
use App\Models\NewsletterCampaign;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use App\Models\Webinar;
use App\Services\Submissions\SpamGuard;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Tests\TestCase;

/** Newsletter, online workshops, video tutorials, page details for Google and private data protection. */
class GrowthNewsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Mail::fake();
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
        $this->travelTo(CarbonImmutable::parse('2026-12-07 08:00', config('app.timezone')));
    }

    private function staff(string $role): User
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

        return $extra + ['name' => 'Kamal Silva', 'email' => 'kamal@shop.lk', 'phone' => '0771234567', 'consent' => true, 'form_token' => $token, 'website' => ''];
    }

    private function subscriber(string $email, string $status = 'subscribed'): NewsletterSubscriber
    {
        return NewsletterSubscriber::create(['email' => $email, 'status' => $status, 'token' => Str::random(40), 'confirmed_at' => now()]);
    }

    public function test_newsletter_needs_confirmation_and_can_be_stopped(): void
    {
        $this->postJson('/api/v1/newsletter', $this->visitor(['consent' => false]))->assertUnprocessable();
        $first = $this->postJson('/api/v1/newsletter', $this->visitor())->assertCreated()->json();
        $person = NewsletterSubscriber::sole();
        $this->assertSame('pending', $person->status);
        Mail::assertQueued(PortalNotice::class, fn ($m) => $m->hasTo('kamal@shop.lk') && str_contains($m->buttonUrl, "/newsletter/confirm/{$person->token}"));

        // Asking again at once gives the same answer and no second email.
        $this->assertSame($first, $this->postJson('/api/v1/newsletter', $this->visitor())->assertCreated()->json());
        Mail::assertQueued(PortalNotice::class, 1);

        $this->postJson("/api/v1/newsletter/{$person->token}/confirm")->assertOk()->assertJsonPath('data.status', 'subscribed');
        $this->postJson('/api/v1/newsletter/'.Str::random(40).'/confirm')->assertNotFound();
        $this->post("/api/v1/newsletter/{$person->token}/unsubscribe", ['List-Unsubscribe' => 'One-Click'])->assertOk();
        $this->assertSame('unsubscribed', $person->fresh()->status);
        $this->postJson("/api/v1/newsletter/{$person->token}/confirm")->assertJsonPath('data.status', 'unsubscribed');
    }

    public function test_newsletter_is_sent_once_in_batches_to_confirmed_people(): void
    {
        config(['services.newsletter.per_minute' => 2]);
        foreach (['a@x.lk', 'b@x.lk', 'c@x.lk'] as $e) {
            $this->subscriber($e);
        }
        $this->subscriber('waiting@x.lk', 'pending');

        $this->staff('hr_manager');
        $this->getJson('/api/v1/admin/newsletter')->assertForbidden();
        $me = $this->staff('marketing_manager');
        $id = $this->postJson('/api/v1/admin/newsletter', ['subject' => 'News', 'body' => '<p>Hello</p><script>x</script>', 'button_text' => 'Read', 'button_url' => 'https://dio.lk'])->assertCreated()->json('data.id');
        $this->assertStringNotContainsString('script', NewsletterCampaign::find($id)->body);
        $this->postJson("/api/v1/admin/newsletter/{$id}/test")->assertOk();
        Mail::assertSent(NewsletterMail::class, fn ($m) => $m->hasTo($me->email) && $m->subscriber === null);

        $this->postJson("/api/v1/admin/newsletter/{$id}/send")->assertOk()->assertJsonPath('data.status', 'sending')->assertJsonPath('data.waiting', 3);
        $this->putJson("/api/v1/admin/newsletter/{$id}", ['subject' => 'Changed', 'body' => 'x'])->assertUnprocessable();
        $this->artisan('app:send-newsletters');
        Mail::assertSent(NewsletterMail::class, 3); // test + first two
        NewsletterSubscriber::where('email', 'c@x.lk')->update(['status' => 'unsubscribed']);
        $this->artisan('app:send-newsletters');
        $this->artisan('app:send-newsletters');
        Mail::assertSent(NewsletterMail::class, 3);
        $this->assertSame('sent', NewsletterCampaign::find($id)->status);

        $mail = Mail::sent(NewsletterMail::class, fn ($m) => $m->subscriber !== null)->first();
        $html = $mail->render();
        $this->assertStringContainsString('<p>Hello</p>', preg_replace('/<p[^>]*>/', '<p>', $html));
        $this->assertStringContainsString('/newsletter/unsubscribe/'.$mail->subscriber->token, $html);
        $this->assertArrayHasKey('List-Unsubscribe-Post', $mail->headers()->text);
    }

    public function test_scheduled_newsletter(): void
    {
        $this->staff('marketing_manager');
        $id = $this->postJson('/api/v1/admin/newsletter', ['subject' => 'News', 'body' => '<p>Hello</p>'])->json('data.id');
        $this->postJson("/api/v1/admin/newsletter/{$id}/send")->assertUnprocessable(); // nobody subscribed
        $this->subscriber('a@x.lk');
        $this->postJson("/api/v1/admin/newsletter/{$id}/send", ['scheduled_at' => '2026-12-07T10:00:00+05:30'])->assertOk()->assertJsonPath('data.status', 'scheduled');
        $this->artisan('app:send-newsletters');
        Mail::assertNotSent(NewsletterMail::class);
        $this->travelTo(CarbonImmutable::parse('2026-12-07 10:01', config('app.timezone')));
        $this->artisan('app:send-newsletters');
        Mail::assertSent(NewsletterMail::class, 1);
    }

    private function event(array $extra = []): array
    {
        return $extra + ['title' => 'Payroll in 30 minutes', 'language' => 'en', 'summary' => 'Learn payroll', 'description' => '<p>Hi</p>', 'starts_at' => '2026-12-10T10:00', 'duration_minutes' => 60, 'capacity' => 1, 'join_url' => 'https://meet.example.com/abc', 'status' => 'published'];
    }

    public function test_workshop_registration_capacity_reminders_and_changes(): void
    {
        $this->staff('hr_manager');
        $this->getJson('/api/v1/admin/events')->assertForbidden();
        $this->staff('marketing_manager');
        $e = $this->postJson('/api/v1/admin/events', $this->event())->assertCreated()->assertJsonPath('data.slug', 'payroll-in-30-minutes-2026-12-10')->json('data');
        $url = "/api/v1/events/{$e['slug']}";

        $this->getJson('/api/v1/events')->assertOk()->assertJsonPath('data.upcoming.0.seats_left', 1);
        $this->assertStringNotContainsString('meet.example.com', $this->getJson($url)->assertOk()->getContent());
        $this->getJson('/api/v1/settings')->assertJsonPath('data.features.events', true);

        $this->postJson("{$url}/register", $this->visitor())->assertCreated();
        $this->postJson("{$url}/register", $this->visitor())->assertCreated(); // same person: no second seat
        $this->postJson("{$url}/register", $this->visitor(['email' => 'late@x.lk']))->assertUnprocessable()->assertJsonValidationErrors('event');
        $this->assertSame(1, Webinar::find($e['id'])->registrations()->count());
        $this->assertSame('webinar', Lead::sole()->source);
        $mail = Mail::queued(WebinarNotice::class)->first();
        $this->assertStringContainsString('meet.example.com/abc', $mail->render());
        $this->assertCount(1, $mail->attachments());

        $this->travelTo(CarbonImmutable::parse('2026-12-09 10:05', config('app.timezone')));
        $this->artisan('app:send-webinar-reminders');
        $this->artisan('app:send-webinar-reminders');
        $this->assertSame(1, Mail::queued(WebinarNotice::class, fn ($m) => $m->kind === 'tomorrow')->count());
        $this->travelTo(CarbonImmutable::parse('2026-12-10 09:00', config('app.timezone')));
        $this->artisan('app:send-webinar-reminders');
        $this->assertSame(1, Mail::queued(WebinarNotice::class, fn ($m) => $m->kind === 'soon')->count());

        $this->deleteJson("/api/v1/admin/events/{$e['id']}")->assertUnprocessable();
        $this->putJson("/api/v1/admin/events/{$e['id']}", $this->event(['starts_at' => '2026-12-12T10:00']))->assertOk();
        $this->assertSame(1, Mail::queued(WebinarNotice::class, fn ($m) => $m->kind === 'changed')->count());
        $this->putJson("/api/v1/admin/events/{$e['id']}", $this->event(['starts_at' => '2026-12-12T10:00', 'status' => 'cancelled']))->assertOk();
        $this->assertSame(1, Mail::queued(WebinarNotice::class, fn ($m) => $m->kind === 'cancelled')->count());
        $this->getJson($url)->assertJsonPath('data.state', 'cancelled');
        $this->get("/api/v1/admin/events/{$e['id']}/export")->assertOk()->assertStreamed();
    }

    public function test_video_tutorials_filter(): void
    {
        HelpArticle::create(['title' => 'With video', 'slug' => 'with-video', 'body' => '<p>x</p>', 'video_url' => 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'status' => 'published', 'published_at' => now()->subDay()]);
        HelpArticle::create(['title' => 'Text only', 'slug' => 'text-only', 'body' => '<p>x</p>', 'status' => 'published', 'published_at' => now()->subDay()]);
        $videos = collect($this->getJson('/api/v1/help?video=1')->assertOk()->json('data'));
        $this->assertTrue($videos->contains('slug', 'with-video'));
        $this->assertFalse($videos->contains('slug', 'text-only'));
    }

    public function test_private_tables_never_go_into_the_starter_package(): void
    {
        foreach (['whatsapp_messages', 'quotations', 'referrals', 'newsletter_subscribers', 'webinar_registrations'] as $t) {
            $this->assertContains($t, ExportStarterContent::PRIVATE_TABLES);
        }
    }
}
