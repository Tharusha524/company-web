<?php

namespace App\Services\WhatsApp;

use App\Jobs\SendSmsAlert;
use App\Mail\PortalNotice;
use App\Models\Lead;
use App\Models\SiteSetting;
use App\Models\User;
use App\Models\WhatsAppConversation;
use App\Models\WhatsAppMessage;
use App\Services\Ai\AiClient;
use App\Services\Ai\ReplyLanguage;
use App\Services\Ai\CompanyDocuments;
use App\Services\Ai\SiteKnowledge;
use App\Services\Sales\LeadService;
use App\Support\ContentCache;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;

/**
 * The WhatsApp assistant: stores incoming messages, answers them with AI from the website's
 * own content (or the FAQs when no AI key is set), and hands the chat to staff when the
 * customer asks for a person, sends a file, or the AI cannot help.
 */
class WhatsAppBot
{
    /** Words that mean "let me talk to a person" (English, Sinhala, Tamil, Singlish). */
    private const HUMAN_WORDS = '/\b(human|agent|real person|a person|someone|staff|representative|operator|call me|talk to (a|your|some)|speak to)\b|මිනිසෙක්|නියෝජිත|කතා කරන්න|மனிதர்|ஊழியர்|பேச வேண்டும்/iu';

    /** AI replies per chat per day before a person takes over (keeps costs predictable). */
    private const DAILY_AI_REPLIES = 30;

    public function __construct(private WhatsAppCloud $cloud, private AiClient $ai) {}

    /**
     * Saves the messages and delivery updates in one webhook call from Meta.
     *
     * @param  array<string, mixed>  $payload
     * @return array<int, int> ids of conversations that have new customer messages
     */
    public function receive(array $payload): array
    {
        $ours = (string) config('services.whatsapp.phone_number_id');
        $conversations = [];

        foreach ((array) ($payload['entry'] ?? []) as $entry) {
            foreach ((array) ($entry['changes'] ?? []) as $change) {
                $value = (array) ($change['value'] ?? []);
                if (($change['field'] ?? '') !== 'messages' || (string) ($value['metadata']['phone_number_id'] ?? '') !== $ours) {
                    continue;
                }
                $names = [];
                foreach ((array) ($value['contacts'] ?? []) as $c) {
                    $names[(string) ($c['wa_id'] ?? '')] = (string) ($c['profile']['name'] ?? '');
                }
                foreach ((array) ($value['messages'] ?? []) as $m) {
                    $id = $this->storeIncoming((array) $m, $names);
                    if ($id !== null) {
                        $conversations[$id] = $id;
                    }
                }
                foreach ((array) ($value['statuses'] ?? []) as $s) {
                    $this->storeStatus((array) $s);
                }
            }
        }

        return array_values($conversations);
    }

    /** Answers the customer's unanswered messages in one chat (safe to call twice). */
    public function respond(WhatsAppConversation $conversation): void
    {
        // Claim the unanswered messages, so two runs never answer the same thing.
        $claimed = WhatsAppMessage::where('conversation_id', $conversation->id)
            ->where('direction', 'in')->whereNull('handled_at')
            ->update(['handled_at' => now()]);
        if ($claimed === 0 || $conversation->mode !== 'bot' || $conversation->status !== 'open') {
            return;
        }

        $last = $conversation->messages()->where('direction', 'in')->latest('id')->first();
        if (! $last) {
            return;
        }
        if ($last->wa_message_id) {
            $this->cloud->markRead($last->wa_message_id);
        }

        if (SiteSetting::where('key', 'whatsapp_bot.enabled')->value('value') === false) {
            $this->handOver($conversation, 'The bot is switched off', sendMessage: false);

            return;
        }
        if ($last->type !== 'text') {
            $this->handOver($conversation, 'The customer sent a '.$last->type);

            return;
        }
        if (preg_match(self::HUMAN_WORDS, $last->body)) {
            $this->handOver($conversation, 'The customer asked for a person');

            return;
        }
        $limit = 'wa-bot:'.$conversation->id;
        if (RateLimiter::tooManyAttempts($limit, self::DAILY_AI_REPLIES)) {
            $this->handOver($conversation, 'Long chat: daily bot limit reached');

            return;
        }
        RateLimiter::hit($limit, 86400);

        $reply = $this->ai->isConfigured() ? $this->ai->complete($this->instructions($last->body).ReplyLanguage::rule($last->body), $this->history($conversation), 500, 'low') : null;

        if ($reply === null) {
            // No AI (or it failed): answer from the FAQs for free, otherwise pass to a person.
            $faq = SiteKnowledge::bestFaq($last->body);
            $faq
                ? $this->send($conversation, $faq['answer']."\n\nMore answers: ".url($faq['url']), 'bot')
                : $this->handOver($conversation, 'The bot had no answer');

            return;
        }

        if (str_contains($reply, '[HANDOVER]')) {
            $text = trim(str_replace('[HANDOVER]', '', $reply));
            if ($text !== '') {
                $this->send($conversation, $this->forWhatsApp($text), 'bot');
            }
            $this->handOver($conversation, 'The bot passed the chat to staff', sendMessage: $text === '');

            return;
        }

        $this->send($conversation, $this->forWhatsApp($reply), 'bot');
    }

    /** Staff take over: the bot stops answering this chat, and staff are told by email (and SMS). */
    public function handOver(WhatsAppConversation $conversation, string $reason, bool $sendMessage = true): void
    {
        $conversation->update(['mode' => 'human', 'handover_reason' => mb_substr($reason, 0, 191)]);
        if ($sendMessage) {
            $this->send($conversation, $this->handoverMessage(), 'bot');
        }
        $this->notifyStaff($conversation, "WhatsApp chat needs a person: {$reason}");
    }

    /** Sends a message and records it in the chat. */
    public function send(WhatsAppConversation $conversation, string $body, string $sender, ?User $user = null): WhatsAppMessage
    {
        $result = $this->cloud->sendText($conversation->wa_id, $body);
        $message = $conversation->messages()->create([
            'direction' => 'out', 'sender' => $sender, 'user_id' => $user?->id, 'type' => 'text', 'body' => $body,
            'wa_message_id' => $result['id'], 'status' => $result['id'] ? 'sent' : 'failed', 'error' => $result['error'],
        ]);
        $conversation->update(['last_message_at' => now()]);

        return $message;
    }

    /** @param array<string, string> $names */
    private function storeIncoming(array $m, array $names): ?int
    {
        $waId = preg_replace('/\D/', '', (string) ($m['from'] ?? '')) ?? '';
        $waMessageId = (string) ($m['id'] ?? '');
        if ($waId === '' || $waMessageId === '' || WhatsAppMessage::where('wa_message_id', $waMessageId)->exists()) {
            return null; // Meta retries webhooks: a message we already have is ignored.
        }

        [$type, $body] = $this->content($m);

        return DB::transaction(function () use ($waId, $waMessageId, $type, $body, $names) {
            $name = mb_substr(trim(strip_tags($names[$waId] ?? '')), 0, 150) ?: null;
            $conversation = WhatsAppConversation::lockForUpdate()->firstOrNew(['wa_id' => $waId]);
            $isNew = ! $conversation->exists;
            $wasClosed = $conversation->status === 'closed';
            $conversation->fill([
                'name' => $name ?? $conversation->name,
                'status' => 'open',
                // A closed chat that starts again goes back to the bot.
                'mode' => $isNew || $wasClosed ? 'bot' : $conversation->mode,
                'last_customer_message_at' => now(),
                'last_message_at' => now(),
                'unread' => $conversation->unread + 1,
            ])->save();

            $conversation->messages()->create([
                'direction' => 'in', 'sender' => 'customer', 'type' => $type, 'body' => $body,
                'wa_message_id' => $waMessageId, 'status' => 'received',
            ]);

            if (! $conversation->lead_id || ! Lead::whereKey($conversation->lead_id)->whereIn('stage', Lead::OPEN_STAGES)->exists()) {
                $conversation->update(['lead_id' => $this->lead($conversation)->id]);
            } else {
                Lead::whereKey($conversation->lead_id)->update(['last_activity_at' => now()]);
            }

            if ($conversation->mode === 'human') {
                $this->notifyStaff($conversation, 'New WhatsApp message waiting for a reply');
            }

            return $conversation->id;
        });
    }

    /** @return array{0: string, 1: string} type and readable text of an incoming message */
    private function content(array $m): array
    {
        $type = (string) ($m['type'] ?? 'unknown');
        $text = match ($type) {
            'text' => (string) ($m['text']['body'] ?? ''),
            'button' => (string) ($m['button']['text'] ?? ''),
            'interactive' => (string) ($m['interactive']['button_reply']['title'] ?? $m['interactive']['list_reply']['title'] ?? ''),
            'image', 'video', 'document' => trim('['.ucfirst($type).'] '.($m[$type]['caption'] ?? $m[$type]['filename'] ?? '')),
            'audio' => '[Voice message]',
            'location' => '[Location] '.trim(($m['location']['name'] ?? '').' '.($m['location']['address'] ?? '')),
            'sticker' => '[Sticker]',
            'contacts' => '[Contact card]',
            default => '[Message type not supported]',
        };

        return [in_array($type, ['text', 'button', 'interactive'], true) ? 'text' : $type, mb_substr(strip_tags($text), 0, 4000)];
    }

    /** @param array<string, mixed> $s */
    private function storeStatus(array $s): void
    {
        $status = (string) ($s['status'] ?? '');
        if (! in_array($status, ['sent', 'delivered', 'read', 'failed'], true)) {
            return;
        }
        $order = ['sent' => 1, 'delivered' => 2, 'read' => 3, 'failed' => 4];
        $message = WhatsAppMessage::where('wa_message_id', (string) ($s['id'] ?? ''))->where('direction', 'out')->first();
        // Updates can arrive out of order: never step back from "read" to "delivered".
        if ($message && ($order[$status] > ($order[$message->status] ?? 0))) {
            $message->update([
                'status' => $status,
                'error' => $status === 'failed' ? mb_substr((string) ($s['errors'][0]['error_data']['details'] ?? $s['errors'][0]['title'] ?? 'failed'), 0, 191) : $message->error,
            ]);
        }
    }

    /** Joins the customer's open lead (matched by phone number) or starts a new one. */
    private function lead(WhatsAppConversation $conversation): Lead
    {
        $lead = LeadService::openByPhone($conversation->wa_id);
        if ($lead) {
            $lead->update(['last_activity_at' => now()]);

            return $lead;
        }

        return Lead::create([
            'name' => $conversation->name ?: $conversation->phone(),
            'phone' => $conversation->phone(),
            'source' => 'whatsapp',
            'stage' => 'new',
            'last_activity_at' => now(),
        ]);
    }

    /** @return array<int, array{role: 'user'|'assistant', content: string}> the recent chat, as the AI expects it */
    private function history(WhatsAppConversation $conversation): array
    {
        $turns = [];
        $recent = $conversation->messages()->latest('id')->limit(16)->get()->reverse();
        foreach ($recent as $m) {
            $role = $m->direction === 'in' ? 'user' : 'assistant';
            if ($turns === [] && $role === 'assistant') {
                continue; // the conversation must start with the customer
            }
            if ($turns !== [] && $turns[count($turns) - 1]['role'] === $role) {
                $turns[count($turns) - 1]['content'] .= "\n".$m->body;
            } else {
                $turns[] = ['role' => $role, 'content' => $m->body];
            }
        }

        return $turns;
    }

    private function instructions(string $question): string
    {
        $site = rtrim((string) config('app.url'), '/');
        $context = Cache::remember('whatsapp-context:'.ContentCache::version(), 600, fn () => SiteKnowledge::context());

        return <<<PROMPT
            You are the WhatsApp assistant of DIO Solutions, a Sri Lankan business software company.
            Answer questions about DIO's products, services, prices and support using only the information below.
            This is WhatsApp: keep replies short (1–4 sentences), friendly and in plain words. No headings or tables.
            For emphasis use *single asterisks*. Give links as full addresses, like {$site}/products/erp.
            Language: reply in the language of the customer's last message. If it contains Sinhala letters, reply in Sinhala; if it contains Tamil letters, reply in Tamil (even when English words are mixed in); Singlish gets simple English. Keep product names in English.
            Never invent prices, features, discounts, dates or promises that are not written below. Do not discuss unrelated topics.
            You can suggest booking a free demo at {$site}/book-a-demo.
            If the customer wants a person, a quote, to buy, has a problem with a system they already use, is upset,
            or you cannot answer from the information below, start your reply with [HANDOVER] and then tell them
            in one short sentence that a team member will reply here soon.

            {$context}
            PROMPT.app(CompanyDocuments::class)->promptFor($question);
    }

    /** WhatsApp does not show Markdown: turn the AI's formatting into WhatsApp's own. */
    private function forWhatsApp(string $text): string
    {
        $site = rtrim((string) config('app.url'), '/');
        $text = preg_replace('/\*\*(.+?)\*\*/s', '*$1*', $text) ?? $text;
        $text = preg_replace('/^#{1,6}\s*/m', '', $text) ?? $text;
        $text = preg_replace_callback('/\[([^\]]+)\]\(([^)\s]+)\)/', fn ($m) => $m[1].' ('.(str_starts_with($m[2], '/') ? $site.$m[2] : $m[2]).')', $text) ?? $text;

        return trim(mb_substr($text, 0, 4000));
    }

    private function handoverMessage(): string
    {
        $setting = SiteSetting::where('key', 'whatsapp_bot.handover_message')->value('value');
        $text = is_array($setting) ? ($setting['en'] ?? '') : (string) $setting;

        return $text !== '' ? $text : 'Thank you! A member of our team will reply to you here soon.';
    }

    private function notifyStaff(WhatsAppConversation $conversation, string $why): void
    {
        // At most one alert per chat every 30 minutes, so a busy chat does not flood inboxes.
        if (! Cache::add('wa-alert:'.$conversation->id, true, 1800)) {
            return;
        }
        $settings = SiteSetting::whereIn('key', ['notifications.support_recipients', 'notifications.enquiry_recipients'])->pluck('value', 'key');
        $to = array_values(array_unique(array_filter([...(array) ($settings['notifications.support_recipients'] ?? []), ...(array) ($settings['notifications.enquiry_recipients'] ?? [])])));
        $who = ($conversation->name ? "{$conversation->name} " : '').'('.$conversation->phone().')';
        if ($to !== []) {
            Mail::to($to)->queue(new PortalNotice(
                "WhatsApp: {$who}",
                $why,
                ["Customer: {$who}", 'Open the chat in the admin panel to reply. WhatsApp allows replies within 24 hours of the customer’s last message.'],
                'Open the chat',
                url('/admin/whatsapp/'.$conversation->id),
            ));
        }
        SendSmsAlert::forLead('WhatsApp chat', $conversation->name ?: 'a customer', $conversation->phone());
    }
}
