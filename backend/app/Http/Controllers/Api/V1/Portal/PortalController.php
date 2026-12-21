<?php

namespace App\Http\Controllers\Api\V1\Portal;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\ReferralFormRequest;
use App\Mail\BookingConfirmation;
use App\Mail\BookingStaffNotice;
use App\Mail\PortalNotice;
use App\Models\Booking;
use App\Models\Customer;
use App\Models\CustomerDocument;
use App\Models\Invoice;
use App\Models\Product;
use App\Models\SiteSetting;
use App\Models\Ticket;
use App\Models\TicketMessage;
use App\Services\Payments\PayHere;
use App\Services\Sales\BookingSlots;
use App\Services\Sales\ReferralService;
use App\Services\Support\TicketService;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Everything a signed-in customer can see and do. Every query is limited to their own company. */
class PortalController extends Controller
{
    private function customer(): Customer
    {
        /** @var Customer */
        return Auth::guard('customer')->user();
    }

    public function dashboard(): JsonResponse
    {
        $c = $this->customer();
        $unpaid = $c->invoices()->where('status', 'unpaid');

        return response()->json(['data' => [
            'systems' => $c->systems()->with('product:id,name,slug,icon')->get()->map(fn ($s) => $this->system($s)),
            'unpaid' => ['count' => (clone $unpaid)->count(), 'total' => (float) (clone $unpaid)->sum('amount')],
            'open_tickets' => $c->tickets()->where('status', '!=', 'closed')->count(),
            'answered_tickets' => $c->tickets()->where('status', 'answered')->count(),
            'next_training' => ($b = $c->bookings()->where('type', 'training')->where('status', 'confirmed')->where('starts_at', '>=', now())->reorder('starts_at')->first())
                ? $this->booking($b) : null,
            'payments_enabled' => PayHere::isConfigured(),
        ]]);
    }

    public function systems(): JsonResponse
    {
        return response()->json(['data' => $this->customer()->systems()->with('product:id,name,slug,icon')->get()->map(fn ($s) => $this->system($s))]);
    }

    /* ---------------- Documents ---------------- */

    public function documents(): JsonResponse
    {
        return response()->json(['data' => $this->customer()->documents()->get(['id', 'title', 'original_name', 'mime', 'size', 'created_at'])]);
    }

    public function downloadDocument(int $id): StreamedResponse
    {
        $doc = CustomerDocument::where('customer_id', $this->customer()->id)->findOrFail($id);
        abort_unless(Storage::disk('local')->exists($doc->path), 404);

        return Storage::disk('local')->download($doc->path, $doc->original_name, ['Cache-Control' => 'no-store, private', 'X-Content-Type-Options' => 'nosniff']);
    }

    /* ---------------- Invoices & payments ---------------- */

    public function invoices(): JsonResponse
    {
        return response()->json([
            'data' => $this->customer()->invoices()->get()->map(fn (Invoice $i) => [
                'id' => $i->id, 'number' => $i->number, 'title' => $i->title, 'items' => $i->items, 'amount' => (float) $i->amount,
                'currency' => $i->currency, 'due_on' => $i->due_on?->toDateString(), 'status' => $i->status, 'paid_at' => $i->paid_at?->toIso8601String(),
                'notes' => $i->notes,
            ]),
            'meta' => [
                'payments_enabled' => PayHere::isConfigured(),
                'bank_details' => SiteSetting::where('key', 'payments.bank_details')->first()?->value['en'] ?? null,
            ],
        ]);
    }

    public function pay(int $id): JsonResponse
    {
        $c = $this->customer();
        $invoice = Invoice::where('customer_id', $c->id)->findOrFail($id);
        if ($invoice->status !== 'unpaid') {
            throw ValidationException::withMessages(['invoice' => 'This invoice is not waiting for payment.']);
        }
        if (! PayHere::isConfigured()) {
            throw ValidationException::withMessages(['invoice' => 'Online payment is not available yet. Please pay by bank transfer.']);
        }

        return response()->json(['data' => ['url' => PayHere::checkoutUrl(), 'fields' => PayHere::checkoutFields($invoice, $c)]]);
    }

    /* ---------------- Support tickets ---------------- */

    public function tickets(): JsonResponse
    {
        return response()->json(['data' => $this->customer()->tickets()->with('product:id,name')->get()->map(fn (Ticket $t) => $this->ticket($t))]);
    }

    public function createTicket(Request $request): JsonResponse
    {
        $c = $this->customer();
        $data = $request->validate([
            'subject' => ['required', 'string', 'min:4', 'max:191'],
            'product' => ['nullable', 'string', 'max:191'],
            'priority' => ['required', Rule::in(Ticket::PRIORITIES)],
            'body' => ['required', 'string', 'min:10', 'max:10000'],
            'attachment' => ['nullable', 'file', 'max:10240'],
        ]);
        $productId = isset($data['product']) ? Product::where('slug', $data['product'])->value('id') : null;

        $ticket = Ticket::create([
            'customer_id' => $c->id, 'product_id' => $productId, 'subject' => strip_tags($data['subject']),
            'priority' => $data['priority'], 'status' => 'open', 'last_reply_at' => now(),
        ]);
        try {
            TicketService::addMessage($ticket, $data['body'], $c, $request->file('attachment'));
        } catch (RuntimeException $e) {
            $ticket->delete();
            TicketService::fileError($e);
        }

        return response()->json(['data' => $this->ticketDetail($ticket->fresh())], 201);
    }

    public function showTicket(int $id): JsonResponse
    {
        return response()->json(['data' => $this->ticketDetail($this->ownTicket($id))]);
    }

    public function replyTicket(Request $request, int $id): JsonResponse
    {
        $ticket = $this->ownTicket($id);
        $data = $request->validate(['body' => ['required', 'string', 'min:2', 'max:10000'], 'attachment' => ['nullable', 'file', 'max:10240']]);
        try {
            TicketService::addMessage($ticket, $data['body'], $this->customer(), $request->file('attachment'));
        } catch (RuntimeException $e) {
            TicketService::fileError($e);
        }

        return response()->json(['data' => $this->ticketDetail($ticket->fresh())]);
    }

    public function closeTicket(int $id): JsonResponse
    {
        $ticket = $this->ownTicket($id);
        $ticket->update(['status' => 'closed', 'closed_at' => now()]);

        return response()->json(['data' => $this->ticketDetail($ticket)]);
    }

    public function rateTicket(Request $request, int $id): JsonResponse
    {
        $ticket = $this->ownTicket($id);
        $data = $request->validate(['rating' => ['required', 'integer', 'between:1,5'], 'comment' => ['nullable', 'string', 'max:1000']]);
        if ($ticket->status !== 'closed') {
            throw ValidationException::withMessages(['rating' => 'You can rate a request after it is closed.']);
        }
        $ticket->update(['rating' => $data['rating'], 'rating_comment' => trim(strip_tags($data['comment'] ?? '')) ?: null, 'rated_at' => now()]);

        // An unhappy customer needs a call.
        if ($data['rating'] <= 2 && ($staff = TicketService::staffEmails())) {
            try {
                Mail::to($staff)->queue(new PortalNotice(
                    "Low rating ({$data['rating']}/5): #{$ticket->id} {$ticket->subject}", "{$ticket->customer->company} was not happy",
                    array_values(array_filter(["**{$ticket->subject}**: {$data['rating']} out of 5 stars.", $ticket->rating_comment])),
                    'Open the ticket', TicketService::front("/admin/support/{$ticket->id}"),
                ));
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return response()->json(['data' => $this->ticketDetail($ticket)]);
    }

    /* ---------------- Recommend a friend ---------------- */

    public function referrals(): JsonResponse
    {
        abort_unless(ReferralService::enabled(), 404);
        $c = $this->customer();

        return response()->json(['data' => [
            'link' => TicketService::front('/invite/'.$c->referralCode()),
            'items' => $c->referrals()->where('is_spam', false)->with('lead:id,stage')->get()->map(fn ($r) => [
                'id' => $r->id, 'name' => $r->name, 'company' => $r->company, 'created_at' => $r->created_at->toIso8601String(),
                // "Lost" is for staff; the customer simply sees that it did not go ahead.
                'progress' => $r->progress(), 'reward_note' => $r->reward_status === 'given' ? $r->reward_note : null,
            ]),
        ]]);
    }

    public function refer(Request $request): JsonResponse
    {
        abort_unless(ReferralService::enabled(), 404);
        $c = $this->customer();
        $d = $request->validate(ReferralFormRequest::friendRules(), ReferralFormRequest::friendMessages());
        ReferralService::create([
            'customer_id' => $c->id, 'referrer_name' => "{$c->name} ({$c->company})", 'referrer_email' => $c->email, 'referrer_phone' => $c->phone,
            'name' => $d['friend_name'], 'email' => isset($d['friend_email']) ? mb_strtolower($d['friend_email']) : null, 'phone' => $d['friend_phone'],
            'company' => $d['friend_company'] ?? null, 'message' => $d['message'] ?? null,
        ], $d['product'] ?? null);

        return $this->referrals()->setStatusCode(201);
    }

    public function ticketAttachment(int $id, int $messageId): StreamedResponse
    {
        $ticket = $this->ownTicket($id);
        $m = TicketMessage::where('ticket_id', $ticket->id)->where('is_internal', false)->findOrFail($messageId);
        abort_unless($m->attachment_path && Storage::disk('local')->exists($m->attachment_path), 404);

        return Storage::disk('local')->download($m->attachment_path, $m->attachment_name, ['Cache-Control' => 'no-store, private', 'X-Content-Type-Options' => 'nosniff']);
    }

    /* ---------------- Training ---------------- */

    public function trainings(): JsonResponse
    {
        $c = $this->customer();

        return response()->json([
            'data' => $c->bookings()->where('type', 'training')->with('product:id,name')->get()->map(fn ($b) => $this->booking($b)),
            'slots' => ['enabled' => BookingSlots::rules()['enabled'], 'slot_minutes' => BookingSlots::rules()['slot'], 'days' => BookingSlots::available()],
        ]);
    }

    public function bookTraining(Request $request): JsonResponse
    {
        $c = $this->customer();
        $data = $request->validate([
            'date' => ['required', 'date_format:Y-m-d'],
            'time' => ['required', 'date_format:H:i'],
            'mode' => ['required', Rule::in(['online', 'onsite', 'phone'])],
            'product' => ['nullable', 'string', 'max:191'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);
        $start = CarbonImmutable::createFromFormat('Y-m-d H:i', "{$data['date']} {$data['time']}", config('app.timezone'));
        $productId = isset($data['product']) ? Product::where('slug', $data['product'])->value('id') : null;

        $booking = Cache::lock('booking-calendar', 10)->block(5, function () use ($c, $data, $start, $productId) {
            if (! BookingSlots::isFree($start)) {
                throw ValidationException::withMessages(['time' => 'Sorry, that time was just taken. Please choose another time.']);
            }

            return Booking::create([
                'type' => 'training', 'customer_id' => $c->id, 'product_id' => $productId, 'name' => $c->name, 'email' => $c->email,
                'phone' => $c->phone, 'company' => $c->company, 'starts_at' => $start, 'duration_minutes' => BookingSlots::rules()['slot'],
                'mode' => $data['mode'], 'notes' => isset($data['notes']) ? strip_tags($data['notes']) : null, 'status' => 'confirmed',
                'token' => Str::random(40), 'consent_at' => now(),
            ]);
        });

        try {
            $booking->load('product');
            Mail::to($c->email)->queue(new BookingConfirmation($booking));
            if ($staff = TicketService::staffEmails()) {
                Mail::to($staff)->queue(new BookingStaffNotice($booking));
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['data' => $this->booking($booking)], 201);
    }

    public function cancelTraining(int $id): JsonResponse
    {
        $b = Booking::where('customer_id', $this->customer()->id)->where('type', 'training')->findOrFail($id);
        if ($b->status === 'confirmed' && $b->starts_at->isFuture()) {
            $b->update(['status' => 'cancelled', 'cancelled_at' => now()]);
            try {
                Mail::to($b->email)->queue(new BookingConfirmation($b->load('product'), cancelled: true));
                if ($staff = TicketService::staffEmails()) {
                    Mail::to($staff)->queue(new BookingStaffNotice($b, cancelled: true));
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return response()->json(['data' => $this->booking($b->fresh('product'))]);
    }

    /* ---------------------------------------------------------------- */

    private function ownTicket(int $id): Ticket
    {
        return Ticket::where('customer_id', $this->customer()->id)->with('product:id,name')->findOrFail($id);
    }

    /** @return array<string, mixed> */
    private function system($s): array
    {
        return [
            'id' => $s->id, 'name' => $s->name, 'plan' => $s->plan, 'status' => $s->status, 'notes' => $s->notes,
            'starts_on' => $s->starts_on?->toDateString(), 'renews_on' => $s->renews_on?->toDateString(),
            'product' => $s->product ? ['name' => $s->product->name, 'slug' => $s->product->slug, 'icon' => $s->product->icon] : null,
        ];
    }

    /** @return array<string, mixed> */
    private function ticket(Ticket $t): array
    {
        return [
            'id' => $t->id, 'subject' => $t->subject, 'priority' => $t->priority, 'status' => $t->status,
            'product' => $t->product?->name, 'last_reply_at' => $t->last_reply_at?->toIso8601String(), 'created_at' => $t->created_at->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function ticketDetail(Ticket $t): array
    {
        return $this->ticket($t) + [
            'rating' => $t->rating, 'rating_comment' => $t->rating_comment,
            'messages' => $t->messages()->where('is_internal', false)->with('user:id,name')->get()->map(fn (TicketMessage $m) => [
                'id' => $m->id, 'body' => $m->body, 'from' => $m->customer_id ? 'you' : 'dio', 'author' => $m->customer_id ? null : ($m->user?->name ?? 'DIO Solutions'),
                'attachment' => $m->attachment_name, 'created_at' => $m->created_at->toIso8601String(),
            ]),
        ];
    }

    /** @return array<string, mixed> */
    private function booking(Booking $b): array
    {
        return [
            'id' => $b->id, 'starts_at' => $b->starts_at->toIso8601String(), 'duration_minutes' => $b->duration_minutes, 'mode' => $b->mode,
            'status' => $b->status, 'product' => $b->product?->name, 'notes' => $b->notes,
            'can_cancel' => $b->status === 'confirmed' && $b->starts_at->isFuture(),
        ];
    }
}
