<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\WhatsAppConversation;
use App\Models\WhatsAppMessage;
use App\Services\Ai\AiClient;
use App\Services\WhatsApp\WhatsAppBot;
use App\Services\WhatsApp\WhatsAppCloud;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** WhatsApp chats: what the bot answered, staff replies, and who is answering (bot or staff). */
class WhatsAppController extends Controller
{
    public function index(Request $request, WhatsAppCloud $cloud, AiClient $ai): JsonResponse
    {
        Gate::authorize('whatsapp.manage');
        $f = $request->validate(['filter' => ['nullable', 'in:all,waiting,bot,closed']]);
        $filter = $f['filter'] ?? 'all';

        $chats = WhatsAppConversation::query()
            ->with(['assignee:id,name', 'messages' => fn ($q) => $q->latest('id')->limit(1)])
            ->when($filter === 'waiting', fn ($q) => $q->where('status', 'open')->where('mode', 'human'))
            ->when($filter === 'bot', fn ($q) => $q->where('status', 'open')->where('mode', 'bot'))
            ->when($filter === 'closed', fn ($q) => $q->where('status', 'closed'))
            ->when($filter === 'all', fn ($q) => $q->where('status', 'open'))
            ->orderByDesc('last_message_at')
            ->limit(200)->get();

        return response()->json([
            'data' => $chats->map(fn (WhatsAppConversation $c) => $this->summary($c)),
            'counts' => [
                'waiting' => WhatsAppConversation::where('status', 'open')->where('mode', 'human')->count(),
                'bot' => WhatsAppConversation::where('status', 'open')->where('mode', 'bot')->count(),
            ],
            'meta' => [
                'configured' => $cloud->isConfigured(),
                'ai' => $ai->label(),
                'webhook_url' => url('/api/v1/whatsapp/webhook'),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        Gate::authorize('whatsapp.manage');
        $chat = WhatsAppConversation::findOrFail($id);
        $chat->update(['unread' => 0]);

        return response()->json(['data' => $this->detail($chat)]);
    }

    public function reply(Request $request, int $id, WhatsAppBot $bot, WhatsAppCloud $cloud): JsonResponse
    {
        Gate::authorize('whatsapp.manage');
        $chat = WhatsAppConversation::findOrFail($id);
        $data = $request->validate(['body' => ['required', 'string', 'min:1', 'max:4000']]);

        if (! $cloud->isConfigured()) {
            throw ValidationException::withMessages(['body' => 'WhatsApp is not connected yet, so messages cannot be sent.']);
        }
        if (! $chat->windowOpen()) {
            throw ValidationException::withMessages(['body' => 'WhatsApp only allows replies within 24 hours of the customer’s last message. Please call the customer instead.']);
        }

        // A staff reply means a person is now handling this chat: the bot stops answering it.
        $chat->update(['mode' => 'human', 'assigned_to' => $chat->assigned_to ?? $request->user()->id, 'unread' => 0]);
        $message = $bot->send($chat, trim($data['body']), 'staff', $request->user());
        if ($message->status === 'failed') {
            throw ValidationException::withMessages(['body' => 'WhatsApp did not accept the message: '.($message->error ?: 'unknown error')]);
        }

        return response()->json(['data' => $this->detail($chat->fresh())]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('whatsapp.manage');
        $chat = WhatsAppConversation::findOrFail($id);
        $data = $request->validate([
            'mode' => ['sometimes', Rule::in(['bot', 'human'])],
            'status' => ['sometimes', Rule::in(['open', 'closed'])],
            'assigned_to' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
        ]);
        if (($data['mode'] ?? null) === 'bot') {
            $data['handover_reason'] = null;
        }
        $chat->update($data);
        ActivityLogger::log('whatsapp_updated', $chat, 'WhatsApp chat with '.$chat->phone().' updated', $data);

        return response()->json(['data' => $this->detail($chat)]);
    }

    /** @return array<string, mixed> */
    private function summary(WhatsAppConversation $c): array
    {
        $last = $c->relationLoaded('messages') ? $c->messages->first() : $c->messages()->latest('id')->first();

        return [
            'id' => $c->id, 'name' => $c->name, 'phone' => $c->phone(), 'mode' => $c->mode, 'status' => $c->status,
            'handover_reason' => $c->handover_reason, 'unread' => $c->unread, 'lead_id' => $c->lead_id,
            'assigned_to' => $c->assigned_to, 'assignee' => $c->assignee?->name,
            'window_open' => $c->windowOpen(),
            'last_message' => $last ? ['body' => mb_substr($last->body, 0, 120), 'sender' => $last->sender] : null,
            'last_message_at' => $c->last_message_at?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function detail(WhatsAppConversation $c): array
    {
        $c->loadMissing('assignee:id,name');

        return $this->summary($c) + [
            'window_closes_at' => $c->last_customer_message_at?->copy()->addHours(24)->toIso8601String(),
            'messages' => $c->messages()->with('user:id,name')->orderBy('id')->limit(500)->get()->map(fn (WhatsAppMessage $m) => [
                'id' => $m->id, 'direction' => $m->direction, 'sender' => $m->sender, 'author' => $m->user?->name,
                'type' => $m->type, 'body' => $m->body, 'status' => $m->status, 'error' => $m->error,
                'created_at' => $m->created_at->toIso8601String(),
            ]),
        ];
    }
}
