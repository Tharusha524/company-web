<?php

namespace Tests\Feature;

use App\Mail\PortalNotice;
use App\Models\Form;
use App\Models\JobPosition;
use App\Models\Lead;
use App\Models\Page;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Models\User;
use App\Services\Ai\AiClient;
use App\Services\Submissions\SpamGuard;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** AI assistant (free and AI modes), AI writing help, approvals, scheduled publishing, form builder, partner page. */
class Stage4FeaturesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Mail::fake();
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
        Page::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
        Product::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
    }

    private function staff(string $role): User
    {
        $this->app['auth']->forgetGuards();
        $this->flushSession();
        $user = User::factory()->create();
        $user->assignRole($role);
        $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        $this->actingAs($user = $user->fresh());

        return $user;
    }

    /** A fake AI: records what it was asked and answers with a fixed text. */
    private function fakeAi(?string $reply = 'AI answer'): object
    {
        $fake = new class($reply) extends AiClient
        {
            public array $calls = [];

            public function __construct(private ?string $reply) {}

            public function isConfigured(): bool
            {
                return true;
            }

            public function complete(string $system, array $messages, int $maxTokens = 1024, string $effort = 'low'): ?string
            {
                $this->calls[] = compact('system', 'messages', 'maxTokens', 'effort');

                return $this->reply;
            }
        };
        $this->app->instance(AiClient::class, $fake);

        return $fake;
    }

    private function token(): string
    {
        $this->travel(-10)->seconds();
        $t = SpamGuard::issueToken();
        $this->travel(10)->seconds();

        return $t;
    }

    /* ---------------- Website assistant ---------------- */

    public function test_without_a_key_the_assistant_answers_from_the_faq_for_free(): void
    {
        $this->postJson('/api/v1/assistant', ['messages' => [['role' => 'user', 'content' => 'Do you train our staff?']]])
            ->assertOk()->assertJsonPath('data.mode', 'faq')
            ->assertJsonPath('data.reply', fn ($r) => str_contains($r, 'trains your staff'));

        $this->postJson('/api/v1/assistant', ['messages' => [['role' => 'user', 'content' => 'xyzzy plugh']]])
            ->assertOk()->assertJsonPath('data.links.0.url', '/book-a-demo');

        $this->postJson('/api/v1/assistant', ['messages' => [['role' => 'assistant', 'content' => 'Hi']]])->assertStatus(422);

        SiteSetting::where('key', 'assistant.enabled')->first()->update(['value' => false]);
        $this->postJson('/api/v1/assistant', ['messages' => [['role' => 'user', 'content' => 'Hello']]])->assertNotFound();
    }

    public function test_with_a_key_the_assistant_uses_ai_with_the_website_content(): void
    {
        $ai = $this->fakeAi('ERP helps you manage stock.');
        $this->postJson('/api/v1/assistant?lang=si', ['messages' => [
            ['role' => 'user', 'content' => 'What is ERP?'], ['role' => 'assistant', 'content' => 'It is a system.'], ['role' => 'user', 'content' => 'Tell me more'],
        ]])->assertOk()->assertJsonPath('data.mode', 'ai')->assertJsonPath('data.reply', 'ERP helps you manage stock.');

        $call = $ai->calls[0];
        $this->assertStringContainsString('ERP System', $call['system']);
        $this->assertStringContainsString('Sinhala', $call['system']);
        $this->assertStringContainsString('Never invent prices', $call['system']);
        $this->assertCount(3, $call['messages']);
        $this->assertSame('low', $call['effort']);
    }

    public function test_if_the_ai_fails_visitors_still_get_the_free_answer(): void
    {
        $this->fakeAi(null);
        $this->postJson('/api/v1/assistant', ['messages' => [['role' => 'user', 'content' => 'Do you train our staff?']]])
            ->assertOk()->assertJsonPath('data.mode', 'faq');
    }

    /* ---------------- AI writing help ---------------- */

    public function test_ai_writing_help_is_off_without_a_key_and_cleans_results_with_one(): void
    {
        $this->staff('content_manager');
        $this->getJson('/api/v1/admin/ai/status')->assertOk()->assertJsonPath('data.configured', false);
        $this->postJson('/api/v1/admin/ai/assist', ['action' => 'improve', 'text' => 'hello'])->assertUnprocessable();

        $ai = $this->fakeAi('<p>ආයුබෝවන්</p><script>alert(1)</script>');
        $this->postJson('/api/v1/admin/ai/assist', ['action' => 'translate_si', 'text' => '<p>Hello</p>', 'html' => true])
            ->assertOk()->assertJsonPath('data.text', '<p>ආයුබෝවන්</p>');
        $this->assertStringContainsString('Sinhala', $ai->calls[0]['system']);
        $this->postJson('/api/v1/admin/ai/assist', ['action' => 'hack', 'text' => 'x'])->assertUnprocessable();
    }

    /* ---------------- Approvals ---------------- */

    public function test_staff_without_publish_rights_send_content_for_approval(): void
    {
        User::factory()->create(['email' => 'approver@dio.test'])->assignRole('administrator');
        $hr = $this->staff('hr_manager');
        $job = ['title' => ['en' => 'Support Engineer'], 'slug' => 'support-engineer', 'status' => 'review', 'summary' => ['en' => 'Help our customers.'], 'employment_type' => 'full_time'];
        $this->postJson('/api/v1/admin/content/jobs', ['status' => 'published'] + $job)->assertForbidden();
        $id = $this->postJson('/api/v1/admin/content/jobs', ['status' => 'draft'] + $job)->assertCreated()->json('data.id');
        $current = $this->getJson("/api/v1/admin/content/jobs/{$id}")->json('data');
        $this->putJson("/api/v1/admin/content/jobs/{$id}", ['status' => 'review'] + $current)->assertOk()->assertJsonPath('data.status', 'review');
        Mail::assertQueued(PortalNotice::class, fn ($m) => str_contains($m->subjectLine, 'Waiting for approval: Support Engineer'));
        $this->getJson('/api/v1/careers')->assertJsonCount(0, 'data'); // not public yet

        $this->staff('administrator');
        $this->getJson('/api/v1/admin/approvals')->assertOk()->assertJsonPath('data.0.title', 'Support Engineer')->assertJsonPath('data.0.by', $hr->name);
        $this->postJson("/api/v1/admin/content/jobs/{$id}/send-back", ['note' => 'Add the salary range'])->assertOk()->assertJsonPath('data.status', 'draft');
        Mail::assertQueued(PortalNotice::class, fn ($m) => $m->hasTo($hr->email) && in_array('Note: Add the salary range', $m->lines, true));

        JobPosition::find($id)->forceFill(['status' => 'review', 'updated_by' => $hr->id])->saveQuietly();
        $current = $this->getJson("/api/v1/admin/content/jobs/{$id}")->json('data');
        $this->putJson("/api/v1/admin/content/jobs/{$id}", ['status' => 'published'] + $current)->assertOk();
        Mail::assertQueued(PortalNotice::class, fn ($m) => $m->hasTo($hr->email) && str_contains($m->subjectLine, 'Published: Support Engineer'));
        $this->getJson('/api/v1/careers')->assertJsonCount(1, 'data');

        $this->staff('hr_manager');
        $this->getJson('/api/v1/admin/approvals')->assertOk()->assertJsonCount(0, 'data');
        $this->postJson("/api/v1/admin/content/jobs/{$id}/send-back")->assertForbidden();
    }

    /* ---------------- Scheduled publishing ---------------- */

    public function test_scheduled_content_appears_on_its_date(): void
    {
        Product::where('slug', 'bizos')->first()->update(['published_at' => now()->addHours(2)]);
        $this->getJson('/api/v1/products/bizos')->assertNotFound();

        $this->travel(2)->hours();
        $this->travel(1)->minutes();
        $this->artisan('app:publish-scheduled')->expectsOutputToContain('went live')->assertSuccessful();
        $this->getJson('/api/v1/products/bizos')->assertOk();
    }

    /* ---------------- Form builder & partner page ---------------- */

    public function test_forms_are_built_in_the_admin_and_checked(): void
    {
        $this->staff('hr_manager');
        $this->getJson('/api/v1/admin/forms')->assertForbidden();

        $this->staff('marketing_manager');
        $base = ['name' => 'Event sign-up', 'slug' => 'event-signup', 'title' => ['en' => 'Join our free seminar'], 'is_active' => true, 'creates_lead' => true];
        $this->postJson('/api/v1/admin/forms', $base + ['fields' => [['key' => 'name', 'label' => 'Name', 'type' => 'text'], ['key' => 'name', 'label' => 'Again', 'type' => 'text']]])
            ->assertUnprocessable()->assertJsonValidationErrors('fields.1.key');
        $this->postJson('/api/v1/admin/forms', $base + ['fields' => [['key' => 'seats', 'label' => 'Seats', 'type' => 'select', 'options' => ['One']]]])
            ->assertUnprocessable()->assertJsonValidationErrors('fields.0.options');

        $id = $this->postJson('/api/v1/admin/forms', $base + ['fields' => [
            ['key' => 'name', 'label' => 'Your name', 'type' => 'text', 'required' => true],
            ['key' => 'email', 'label' => 'Email', 'type' => 'email', 'required' => true],
            ['key' => 'seats', 'label' => 'Seats', 'type' => 'select', 'required' => true, 'options' => ['1', '2', '3']],
            ['key' => 'note', 'label' => '<b>Note</b>', 'type' => 'textarea'],
        ]])->assertCreated()->assertJsonPath('data.fields.3.label', 'Note')->json('data.id');

        // The anti-spam token address used by every website form must never be taken by a form.
        $this->getJson('/api/v1/forms/token')->assertOk()->assertJsonStructure(['token']);
        $this->postJson('/api/v1/admin/forms', ['slug' => 'token'] + $base + ['fields' => [['key' => 'name', 'label' => 'Name', 'type' => 'text']]])
            ->assertUnprocessable()->assertJsonValidationErrors('slug');
        $this->getJson('/api/v1/forms/event-signup')->assertOk()->assertJsonCount(4, 'data.fields')->assertJsonPath('data.title', 'Join our free seminar');

        $this->postJson('/api/v1/forms/event-signup/submit', ['fields' => ['name' => 'Amal', 'email' => 'amal@x.lk', 'seats' => '9'], 'consent' => true, 'form_token' => $this->token()])
            ->assertUnprocessable()->assertJsonValidationErrors('fields.seats');
        $this->postJson('/api/v1/forms/event-signup/submit', ['fields' => ['name' => 'Amal', 'email' => 'AMAL@x.lk', 'seats' => '2', 'note' => '=HYPERLINK("x")'], 'consent' => true, 'form_token' => $this->token(), 'website' => ''])
            ->assertCreated();
        $this->postJson('/api/v1/forms/event-signup/submit', ['fields' => ['name' => 'Bot', 'email' => 'bot@x.lk', 'seats' => '1'], 'consent' => true, 'form_token' => $this->token(), 'website' => 'http://spam'])
            ->assertCreated();

        $this->assertSame(1, Lead::where('email', 'amal@x.lk')->where('source', 'form')->count());
        $this->assertSame(0, Lead::where('email', 'bot@x.lk')->count());
        Mail::assertQueued(PortalNotice::class, fn ($m) => str_contains($m->subjectLine, 'New form: Event sign-up — Amal'));

        $this->getJson("/api/v1/admin/forms/{$id}/submissions")->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.data.seats', '2');
        $csv = $this->get("/api/v1/admin/forms/{$id}/export")->assertOk()->streamedContent();
        $this->assertStringContainsString("'=HYPERLINK", $csv);
        $this->assertStringNotContainsString('bot@x.lk', $csv);

        Form::find($id)->update(['is_active' => false]);
        $this->getJson('/api/v1/forms/event-signup')->assertNotFound();
    }

    public function test_partner_page_shows_the_partner_application_form(): void
    {
        $sections = $this->getJson('/api/v1/pages/partners')->assertOk()->json('data.sections');
        $this->assertSame('form', $sections[2]['type']);
        $this->assertSame('partner-application', $sections[2]['data']['form']);
        $this->getJson('/api/v1/forms/partner-application')->assertOk()->assertJsonPath('data.fields.5.type', 'select');

        // The page editor keeps the form section.
        $this->staff('content_manager');
        $page = Page::where('slug', 'partners')->first();
        $body = $this->getJson("/api/v1/admin/pages/{$page->id}")->json('data');
        $this->putJson("/api/v1/admin/pages/{$page->id}", $body)->assertOk();
        $this->assertSame('partner-application', $page->sections()->where('type', 'form')->first()->data['form']);
    }
}
