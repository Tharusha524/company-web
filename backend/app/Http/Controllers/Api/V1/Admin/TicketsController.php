<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Ticket;
use App\Models\TicketMessage;
use App\Services\Support\TicketService;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Support desk: customers' tickets, replies, internal notes, status and assignment. */
class TicketsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('support.manage');
        $f = $request->validate(['status' => ['nullable', Rule::in([...Ticket::STATUSES, 'all'])], 'assigned' => ['nullable', 'in:me']]);
        $status = $f['status'] ?? 'open';

        $tickets = Ticket::query()
            ->with(['customer:id,company,name', 'product:id,name', 'assignee:id,name'])
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->when(($f['assigned'] ?? null) === 'me', fn ($q) => $q->where('assigned_to', $request->user()->id))
            ->orderByRaw("CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'normal' THEN 2 ELSE 3 END")
            ->orderBy('last_reply_at')
            ->limit(300)
            ->get();

        return response()->json([
            'data' => $tickets->map(fn (Ticket $t) => $this->summary($t)),
            'rating' => ['average' => ($avg = Ticket::whereNotNull('rating')->avg('rating')) !== null ? round((float) $avg, 1) : null, 'count' => Ticket::whereNotNull('rating')->count()],
            'counts' => Ticket::selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        Gate::authorize('support.manage');

        return response()->json(['data' => $this->detail(Ticket::findOrFail($id))]);
    }

    public function reply(Request $request, int $id): JsonResponse
    {
        Gate::authorize('support.manage');
        $ticket = Ticket::findOrFail($id);
        $data = $request->validate(['body' => ['required', 'string', 'min:2', 'max:10000'], 'internal' => ['boolean'], 'attachment' => ['nullable', 'file', 'max:10240']]);
        try {
            TicketService::addMessage($ticket, $data['body'], $request->user(), $request->file('attachment'), (bool) ($data['internal'] ?? false));
        } catch (RuntimeException $e) {
            TicketService::fileError($e);
        }
        if (! $ticket->assigned_to) {
            $ticket->update(['assigned_to' => $request->user()->id]);
        }

        return response()->json(['data' => $this->detail($ticket->fresh())]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('support.manage');
        $ticket = Ticket::findOrFail($id);
        $data = $request->validate([
            'status' => ['sometimes', Rule::in(Ticket::STATUSES)],
            'priority' => ['sometimes', Rule::in(Ticket::PRIORITIES)],
            'assigned_to' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
        ]);
        $closing = ($data['status'] ?? null) === 'closed' && $ticket->status !== 'closed';
        if ($closing) {
            $data['closed_at'] = now();
        }
        $ticket->update($data);
        if ($closing && ! $ticket->rating) {
            TicketService::askForRating($ticket);
        }
        ActivityLogger::log('ticket_updated', $ticket, "Ticket #{$ticket->id} updated", $data);

        return response()->json(['data' => $this->detail($ticket)]);
    }

    public function attachment(int $id, int $messageId): StreamedResponse
    {
        Gate::authorize('support.manage');
        $m = TicketMessage::where('ticket_id', $id)->findOrFail($messageId);
        abort_unless($m->attachment_path && Storage::disk('local')->exists($m->attachment_path), 404);

        return Storage::disk('local')->download($m->attachment_path, $m->attachment_name, ['Cache-Control' => 'no-store, private', 'X-Content-Type-Options' => 'nosniff']);
    }

    /** @return array<string, mixed> */
    private function summary(Ticket $t): array
    {
        return [
            'id' => $t->id, 'subject' => $t->subject, 'priority' => $t->priority, 'status' => $t->status, 'rating' => $t->rating,
            'customer' => $t->customer ? ['id' => $t->customer->id, 'company' => $t->customer->company, 'name' => $t->customer->name] : null,
            'product' => $t->product?->name, 'assigned_to' => $t->assigned_to, 'assignee' => $t->assignee?->name,
            'last_reply_at' => $t->last_reply_at?->toIso8601String(), 'created_at' => $t->created_at->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function detail(Ticket $t): array
    {
        $t->loadMissing(['customer', 'product:id,name', 'assignee:id,name']);

        return $this->summary($t) + [
            'customer_email' => $t->customer?->email,
            'customer_phone' => $t->customer?->phone,
            'rating_comment' => $t->rating_comment,
            'messages' => $t->messages()->with(['user:id,name', 'customer:id,name'])->get()->map(fn (TicketMessage $m) => [
                'id' => $m->id, 'body' => $m->body, 'is_internal' => $m->is_internal, 'from' => $m->customer_id ? 'customer' : 'staff',
                'author' => $m->customer_id ? $m->customer?->name : $m->user?->name, 'attachment' => $m->attachment_name,
                'created_at' => $m->created_at->toIso8601String(),
            ]),
        ];
    }
}
