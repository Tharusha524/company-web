<?php

namespace Tests\Feature;

use App\Mail\PortalNotice;
use App\Models\Lead;
use App\Models\Page;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Models\User;
use App\Models\WhatsAppConversation;
use App\Models\WhatsAppMessage;
use App\Services\Ai\AiClient;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as HttpRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** WhatsApp AI bot: webhook security, answers, handover to staff, staff replies, Gemini support. */
class WhatsAppBotTest extends TestCase
{
    use RefreshDatabase;

    private int $sent = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Mail::fake();
        Page::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
        Product::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
        config([
            'services.whatsapp.token' => 'test-token',
            'services.whatsapp.phone_number_id' => '1112223334',
            'services.whatsapp.app_secret' => 'app-secret',
            'services.whatsapp.verify_token' => 'my-verify-token',
            'services.anthropic.key' => null,
            'services.gemini.key' => null,
        ]);
        SiteSetting::where('key', 'notifications.support_recipients')->first()->update(['value' => ['support@dio.test']]);
        $this->sent = 0;
        Http::fake([
            'graph.facebook.com/*' => function () {
                $this->sent++;

                return Http::response(['messaging_product' => 'whatsapp', 'messages' => [['id' => 'wamid.OUT'.$this->sent]]]);
            },
        ]);
    }

    /** A fake AI that records what it was asked. */
    private function fakeAi(?string $reply): object
    {
        $fake = new class($reply) extends AiClient
        {
            public array $calls = [];

            public function __construct(private ?string $reply) {}

            public function provider(): ?string
            {
                return 'claude';
            }

            public function complete(string $system, array $messages, int $maxTokens = 1024, string $effort = 'low'): ?string
            {
                $this->calls[] = compact('system', 'messages');

                return $this->reply;
            }
        };
        $this->app->instance(AiClient::class, $fake);

        return $fake;
    }

    /** @return array<string, mixed> */
    private function payload(string $text, string $id = 'wamid.IN1', string $from = '94771234567', string $type = 'text'): array
    {
        $message = ['from' => $from, 'id' => $id, 'timestamp' => (string) time(), 'type' => $type];
        $message[$type] = $type === 'text' ? ['body' => $text] : ['caption' => $text, 'id' => 'media1'];

        return ['object' => 'whatsapp_business_account', 'entry' => [['id' => 'WABA', 'changes' => [['field' => 'messages', 'value' => [
            'messaging_product' => 'whatsapp',
            'metadata' => ['display_phone_number' => '94110000000', 'phone_number_id' => '1112223334'],
            'contacts' => [['profile' => ['name' => 'Nimal Perera'], 'wa_id' => $from]],
            'messages' => [$message],
        ]]]]]];
    }

    private function webhook(array $payload, ?string $secret = 'app-secret')
    {
        $body = json_encode($payload);
        $sig = 'sha256='.hash_hmac('sha256', $body, (string) $secret);

        return $this->call('POST', '/api/v1/whatsapp/webhook', [], [], [], ['CONTENT_TYPE' => 'application/json', 'HTTP_X_HUB_SIGNATURE_256' => $sig], $body);
    }

    private function sentBodies(): array
    {
        return Http::recorded()->map(fn ($pair) => $pair[0]->data())
            ->filter(fn ($d) => ($d['type'] ?? null) === 'text')->map(fn ($d) => $d['text']['body'])->values()->all();
    }

    public function test_meta_can_verify_the_webhook_only_with_the_right_token(): void
    {
        $this->get('/api/v1/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=my-verify-token&hub.challenge=12345')
            ->assertOk()->assertSee('12345');
        $this->get('/api/v1/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345')->assertForbidden();

        config(['services.whatsapp.token' => null]);
        $this->get('/api/v1/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=my-verify-token&hub.challenge=1')->assertForbidden();
    }

    public function test_messages_without_a_valid_signature_are_rejected(): void
    {
        $this->webhook($this->payload('Hello'), 'wrong-secret')->assertForbidden();
        $this->assertSame(0, WhatsAppMessage::count());

        config(['services.whatsapp.app_secret' => null]);
        $this->webhook($this->payload('Hello'))->assertNotFound();
    }

    public function test_the_bot_answers_with_ai_and_the_customer_becomes_a_lead(): void
    {
        $ai = $this->fakeAi('Our **ERP System** connects finance and stock. See [the ERP page](/products/erp).');

        $this->webhook($this->payload('What does your ERP do?'))->assertOk();

        $chat = WhatsAppConversation::sole();
        $this->assertSame(['94771234567', 'Nimal Perera', 'bot', 'open'], [$chat->wa_id, $chat->name, $chat->mode, $chat->status]);
        $lead = Lead::findOrFail($chat->lead_id);
        $this->assertSame(['whatsapp', '+94771234567', null], [$lead->source, $lead->phone, $lead->email]);

        // The AI saw the website content and the customer's words, and the answer reached WhatsApp
        // in WhatsApp formatting (no Markdown).
        $this->assertStringContainsString('ERP System', $ai->calls[0]['system']);
        $this->assertSame([['role' => 'user', 'content' => 'What does your ERP do?']], $ai->calls[0]['messages']);
        $reply = $this->sentBodies()[0];
        $this->assertStringContainsString('*ERP System*', $reply);
        $this->assertStringContainsString('the ERP page (http', $reply);
        $this->assertStringNotContainsString('**', $reply);
        Http::assertSent(fn (HttpRequest $r) => ($r->data()['status'] ?? null) === 'read' && $r->data()['message_id'] === 'wamid.IN1');
        Http::assertSent(fn (HttpRequest $r) => $r->hasHeader('Authorization', 'Bearer test-token') && str_contains($r->url(), '/1112223334/messages'));

        $out = WhatsAppMessage::where('direction', 'out')->sole();
        $this->assertSame(['bot', 'sent', 'wamid.OUT2'], [$out->sender, $out->status, $out->wa_message_id]);
        $this->assertNotNull(WhatsAppMessage::where('direction', 'in')->sole()->handled_at);
    }

    public function test_a_repeated_webhook_is_ignored_and_the_chat_history_is_sent_to_the_ai(): void
    {
        $ai = $this->fakeAi('Answer');
        $this->webhook($this->payload('Hi'))->assertOk();
        $this->webhook($this->payload('Hi'))->assertOk(); // Meta retry: same message id
        $this->assertSame(1, WhatsAppMessage::where('direction', 'in')->count());
        $this->assertCount(1, $ai->calls);

        $this->webhook($this->payload('How much is the POS?', 'wamid.IN2'))->assertOk();
        $this->assertSame([
            ['role' => 'user', 'content' => 'Hi'],
            ['role' => 'assistant', 'content' => 'Answer'],
            ['role' => 'user', 'content' => 'How much is the POS?'],
        ], $ai->calls[1]['messages']);
    }

    public function test_asking_for_a_person_hands_the_chat_to_staff(): void
    {
        $ai = $this->fakeAi('should not be used');
        $this->webhook($this->payload('Can I talk to a real person please?'))->assertOk();

        $chat = WhatsAppConversation::sole();
        $this->assertSame('human', $chat->mode);
        $this->assertSame('The customer asked for a person', $chat->handover_reason);
        $this->assertSame([], $ai->calls);
        $this->assertSame(['Thank you! A member of our team will reply to you here soon.'], $this->sentBodies());
        Mail::assertQueued(PortalNotice::class, fn ($m) => $m->hasTo('support@dio.test') && str_contains($m->buttonUrl, '/admin/whatsapp/'.$chat->id));

        // While staff are handling it, the bot stays quiet.
        $this->webhook($this->payload('Hello?', 'wamid.IN2'))->assertOk();
        $this->assertCount(1, $this->sentBodies());
    }

    public function test_the_ai_can_pass_the_chat_to_staff_and_photos_go_to_staff(): void
    {
        $this->fakeAi('[HANDOVER] A team member will send you a quote here soon.');
        $this->webhook($this->payload('I want a quote for 3 shops'))->assertOk();
        $this->assertSame('human', WhatsAppConversation::sole()->mode);
        $this->assertSame(['A team member will send you a quote here soon.'], $this->sentBodies());

        $this->webhook($this->payload('my invoice', 'wamid.P1', '94770000001', 'image'))->assertOk();
        $photoChat = WhatsAppConversation::where('wa_id', '94770000001')->sole();
        $this->assertSame(['human', 'The customer sent a image'], [$photoChat->mode, $photoChat->handover_reason]);
        $this->assertSame('[Image] my invoice', $photoChat->messages()->first()->body);
    }

    public function test_without_an_ai_key_the_bot_answers_from_the_faqs_or_hands_over(): void
    {
        $faq = \App\Services\Ai\SiteKnowledge::faqs()[0] ?? null;
        $this->assertNotNull($faq, 'the seeded FAQ page has questions');

        $this->webhook($this->payload($faq['question']))->assertOk();
        $this->assertStringStartsWith(mb_substr($faq['answer'], 0, 30), $this->sentBodies()[0]);
        $this->assertSame('bot', WhatsAppConversation::sole()->mode);

        $this->webhook($this->payload('zzqx blorptang', 'wamid.IN2', '94770000002'))->assertOk();
        $this->assertSame('human', WhatsAppConversation::where('wa_id', '94770000002')->sole()->mode);
    }

    public function test_switching_the_bot_off_sends_every_chat_to_staff_silently(): void
    {
        $this->fakeAi('should not be used');
        SiteSetting::where('key', 'whatsapp_bot.enabled')->first()->update(['value' => false]);
        $this->webhook($this->payload('Hello'))->assertOk();

        $this->assertSame('human', WhatsAppConversation::sole()->mode);
        $this->assertSame([], $this->sentBodies());
        Mail::assertQueued(PortalNotice::class);
    }

    public function test_delivery_updates_are_recorded_in_order(): void
    {
        $this->fakeAi('Answer');
        $this->webhook($this->payload('Hi'))->assertOk();
        $out = WhatsAppMessage::where('direction', 'out')->sole();

        $status = fn (string $s) => ['entry' => [['changes' => [['field' => 'messages', 'value' => [
            'metadata' => ['phone_number_id' => '1112223334'],
            'statuses' => [['id' => $out->wa_message_id, 'status' => $s, 'recipient_id' => '94771234567']],
        ]]]]]];
        $this->webhook($status('read'))->assertOk();
        $this->webhook($status('delivered'))->assertOk(); // arrives late: must not undo "read"
        $this->assertSame('read', $out->fresh()->status);
    }

    public function test_an_existing_lead_with_the_same_phone_is_reused(): void
    {
        $lead = Lead::create(['name' => 'Nimal', 'email' => 'nimal@example.lk', 'phone' => '077 123 4567', 'source' => 'enquiry', 'stage' => 'contacted']);
        $this->fakeAi('Answer');
        $this->webhook($this->payload('Hi again'))->assertOk();

        $this->assertSame($lead->id, WhatsAppConversation::sole()->lead_id);
        $this->assertSame(1, Lead::count());
    }

    public function test_staff_can_reply_within_24_hours_and_take_over(): void
    {
        $this->fakeAi('Answer');
        $this->webhook($this->payload('Hi'))->assertOk();
        $chat = WhatsAppConversation::sole();

        $staff = User::factory()->create();
        $staff->assignRole('support_manager');
        $staff->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        $this->actingAs($staff->fresh())->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);

        $this->getJson('/api/v1/admin/whatsapp')->assertOk()
            ->assertJsonPath('data.0.phone', '+94771234567')->assertJsonPath('meta.configured', true);
        $this->getJson("/api/v1/admin/whatsapp/{$chat->id}")->assertOk()->assertJsonCount(2, 'data.messages');

        $this->postJson("/api/v1/admin/whatsapp/{$chat->id}/reply", ['body' => 'Hi Nimal, this is Kasun from DIO.'])
            ->assertOk()->assertJsonPath('data.mode', 'human')->assertJsonPath('data.messages.2.sender', 'staff');
        $this->assertContains('Hi Nimal, this is Kasun from DIO.', $this->sentBodies());

        // Hand it back to the bot.
        $this->patchJson("/api/v1/admin/whatsapp/{$chat->id}", ['mode' => 'bot'])->assertOk()->assertJsonPath('data.mode', 'bot');

        // After 24 hours WhatsApp does not allow free replies.
        $this->travel(25)->hours();
        $this->postJson("/api/v1/admin/whatsapp/{$chat->id}/reply", ['body' => 'Hello?'])->assertUnprocessable()->assertJsonValidationErrors('body');
    }

    public function test_only_staff_with_the_whatsapp_permission_can_read_chats(): void
    {
        $user = User::factory()->create();
        $user->assignRole('content_manager');
        $this->actingAs($user->fresh())->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin'])
            ->getJson('/api/v1/admin/whatsapp')->assertForbidden();
    }

    public function test_the_catch_up_command_answers_missed_messages(): void
    {
        $ai = $this->fakeAi('Late answer');
        $chat = WhatsAppConversation::create(['wa_id' => '94775550000', 'mode' => 'bot', 'status' => 'open', 'last_customer_message_at' => now(), 'last_message_at' => now()]);
        $chat->messages()->create(['direction' => 'in', 'sender' => 'customer', 'type' => 'text', 'body' => 'Hello?', 'wa_message_id' => 'wamid.X']);
        $this->travel(2)->minutes();

        $this->artisan('app:whatsapp-catch-up')->assertSuccessful();
        $this->artisan('app:whatsapp-catch-up')->assertSuccessful(); // nothing left: no second answer
        $this->assertCount(1, $ai->calls);
        $this->assertSame(['Late answer'], $this->sentBodies());
    }

    public function test_gemini_is_used_when_its_key_is_set(): void
    {
        config(['services.gemini.key' => 'g-key', 'services.gemini.model' => 'gemini-flash-latest', 'services.ai.provider' => '']);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::response(['candidates' => [[
            'content' => ['role' => 'model', 'parts' => [['text' => 'thinking...', 'thought' => true], ['text' => 'Gemini says hi']]],
            'finishReason' => 'STOP',
        ]]])]);

        $ai = app(AiClient::class);
        $this->assertSame('gemini', $ai->provider());
        $this->assertSame('Gemini says hi', $ai->complete('Be brief.', [['role' => 'user', 'content' => 'Hi'], ['role' => 'assistant', 'content' => 'Hello'], ['role' => 'user', 'content' => 'Prices?']]));

        Http::assertSent(fn (HttpRequest $r) => str_contains($r->url(), 'models/gemini-flash-latest:generateContent')
            && $r->hasHeader('x-goog-api-key', 'g-key')
            && $r['systemInstruction']['parts'][0]['text'] === 'Be brief.'
            && array_column($r['contents'], 'role') === ['user', 'model', 'user']);

        // Both keys: Claude first unless AI_PROVIDER says otherwise.
        config(['services.anthropic.key' => 'c-key']);
        $this->assertSame('claude', $ai->provider());
        config(['services.ai.provider' => 'gemini']);
        $this->assertSame('gemini', $ai->provider());
    }

    public function test_a_blocked_or_failed_gemini_answer_falls_back(): void
    {
        config(['services.gemini.key' => 'g-key']);
        Http::fake(['generativelanguage.googleapis.com/*' => Http::sequence()
            ->push(['candidates' => [['finishReason' => 'SAFETY', 'content' => ['parts' => [['text' => 'x']]]]]])
            ->push(['error' => ['status' => 'INVALID_ARGUMENT']], 400)]);

        $ai = app(AiClient::class);
        $this->assertNull($ai->complete('s', [['role' => 'user', 'content' => 'Hi']]));
        $this->assertNull($ai->complete('s', [['role' => 'user', 'content' => 'Hi']]));
    }
}
