<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Mail\PortalNotice;
use App\Models\Quotation;
use App\Services\Sales\LeadService;
use App\Support\ActivityLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Staff write quotations; the customer opens, accepts or declines them through a private link. */
class QuotationsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('enquiries.view');
        $f = $request->validate(['status' => ['nullable', Rule::in([...Quotation::STATUSES, 'all'])], 'search' => ['nullable', 'string', 'max:100']]);

        $list = Quotation::query()
            ->when(($f['status'] ?? 'all') !== 'all', fn (Builder $q) => $q->where('status', $f['status']))
            ->when($f['search'] ?? null, function (Builder $q, string $s) {
                $like = '%'.addcslashes($s, '%_\\').'%';
                $q->where(fn (Builder $w) => $w->where('number', 'like', $like)->orWhere('name', 'like', $like)
                    ->orWhere('company', 'like', $like)->orWhere('title', 'like', $like)->orWhere('email', 'like', $like));
            })
            ->latest('id')->limit(300)->get();

        return response()->json([
            'data' => $list->map(fn (Quotation $q) => $this->summary($q)),
            'counts' => Quotation::selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
        ]);
    }

    public function show(int $id): JsonResponse
    {
        Gate::authorize('enquiries.view');

        return $this->detail(Quotation::findOrFail($id));
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('enquiries.manage');
        $data = $this->validated($request);
        // One at a time, so two quotations never get the same number.
        $q = Cache::lock('quotation-number', 10)->block(5, fn () => Quotation::create($data + [
            'number' => Quotation::nextNumber(), 'token' => Str::random(40), 'status' => 'draft', 'created_by' => $request->user()->id,
        ]));
        ActivityLogger::log('quotation_created', $q, "Quotation {$q->number} for {$q->name}");

        return $this->detail($q)->setStatusCode(201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('enquiries.manage');
        $q = Quotation::findOrFail($id);
        $this->mustBe($q, ['draft'], 'A quotation that was sent cannot be changed. Make a copy instead.');
        $q->update($this->validated($request));

        return $this->detail($q);
    }

    /** Emails the private link. Sending again repeats the email. */
    public function send(int $id): JsonResponse
    {
        Gate::authorize('enquiries.manage');
        $q = Quotation::findOrFail($id);
        $this->mustBe($q, ['draft', 'sent'], 'This quotation is already finished. Make a copy instead.');
        if ($q->valid_until?->endOfDay()->isPast()) {
            throw ValidationException::withMessages(['valid_until' => 'The "valid until" date has passed.'.($q->status === 'sent' ? ' Make a copy with a new date.' : '')]);
        }

        $again = $q->status === 'sent';
        $q->update(['status' => 'sent', 'sent_at' => now()]);
        $lead = $q->lead ?? LeadService::attach($q, 'quotation');
        if (! $again) {
            $lead->fill(['value' => $q->amount, 'last_activity_at' => now()]);
            if (in_array($lead->stage, ['new', 'contacted', 'demo'], true)) {
                $lead->stage = 'proposal';
            }
            $lead->save();
        }

        Mail::to($q->email)->queue(new PortalNotice(
            "Your quotation {$q->number} from DIO Solutions", 'Your quotation is ready',
            array_values(array_filter([
                "**{$q->title}**", "Total: {$q->currency} ".number_format((float) $q->amount, 2),
                $q->valid_until ? 'Valid until '.$q->valid_until->format('j F Y').'.' : null,
                'You can read it and accept it online. This link is private, so please do not share it.',
            ])),
            'Open the quotation', $q->url(),
        ));
        ActivityLogger::log('quotation_sent', $q, "Quotation {$q->number} sent to {$q->email}");

        return $this->detail($q->refresh());
    }

    public function cancel(int $id): JsonResponse
    {
        Gate::authorize('enquiries.manage');
        $q = Quotation::findOrFail($id);
        $this->mustBe($q, ['sent'], 'Only a quotation that is waiting for an answer can be cancelled.');
        $q->update(['status' => 'cancelled']);
        ActivityLogger::log('quotation_cancelled', $q, "Quotation {$q->number} cancelled");

        return $this->detail($q);
    }

    public function copy(Request $request, int $id): JsonResponse
    {
        Gate::authorize('enquiries.manage');
        $q = Quotation::findOrFail($id);
        $new = Cache::lock('quotation-number', 10)->block(5, fn () => Quotation::create([
            ...$q->only(['lead_id', 'name', 'email', 'phone', 'company', 'title', 'items', 'amount', 'currency', 'notes']),
            'number' => Quotation::nextNumber(), 'token' => Str::random(40), 'status' => 'draft', 'valid_until' => today()->addDays(30), 'created_by' => $request->user()->id,
        ]));

        return $this->detail($new)->setStatusCode(201);
    }

    public function destroy(int $id): JsonResponse
    {
        Gate::authorize('enquiries.manage');
        $q = Quotation::findOrFail($id);
        $this->mustBe($q, ['draft'], 'Only drafts can be deleted.');
        $q->delete();

        return response()->json(null, 204);
    }

    /* ---------------------------------------------------------------- */

    /** @param array<int, string> $statuses */
    private function mustBe(Quotation $q, array $statuses, string $message): void
    {
        if (! in_array($q->status, $statuses, true)) {
            throw ValidationException::withMessages(['status' => $message]);
        }
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $d = $request->validate([
            'lead_id' => ['nullable', 'integer', 'exists:leads,id'],
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email:rfc', 'max:191'],
            'phone' => ['nullable', 'string', 'max:40'],
            'company' => ['nullable', 'string', 'max:191'],
            'title' => ['required', 'string', 'max:191'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.description' => ['required', 'string', 'max:500'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0', 'max:100000'],
            'items.*.unit_price' => ['required', 'numeric', 'min:0', 'max:100000000'],
            'currency' => ['required', Rule::in(['LKR', 'USD'])],
            'valid_until' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:today'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ], [], ['items.*.description' => 'item description', 'items.*.quantity' => 'quantity', 'items.*.unit_price' => 'price']);

        $d['items'] = array_map(fn ($i) => [
            'description' => strip_tags($i['description']), 'quantity' => (float) $i['quantity'], 'unit_price' => round((float) $i['unit_price'], 2),
        ], array_values($d['items']));
        // The total always comes from the items, never from the browser.
        $d['amount'] = round(array_sum(array_map(fn ($i) => round($i['quantity'] * $i['unit_price'], 2), $d['items'])), 2);
        if ($d['amount'] > 9999999999) {
            throw ValidationException::withMessages(['items' => 'The total is too large.']);
        }
        foreach (['name', 'company', 'title', 'notes'] as $k) {
            $d[$k] = isset($d[$k]) ? strip_tags($d[$k]) : null;
        }
        $d['email'] = mb_strtolower($d['email']);

        return $d;
    }

    /** @return array<string, mixed> */
    private function summary(Quotation $q): array
    {
        return [
            'id' => $q->id, 'number' => $q->number, 'title' => $q->title, 'name' => $q->name, 'company' => $q->company, 'email' => $q->email,
            'amount' => (float) $q->amount, 'currency' => $q->currency, 'status' => $q->isExpired() ? 'expired' : $q->status,
            'valid_until' => $q->valid_until?->toDateString(), 'sent_at' => $q->sent_at?->toIso8601String(),
            'first_viewed_at' => $q->first_viewed_at?->toIso8601String(), 'last_viewed_at' => $q->last_viewed_at?->toIso8601String(), 'view_count' => $q->view_count,
            'created_at' => $q->created_at->toIso8601String(),
        ];
    }

    private function detail(Quotation $q): JsonResponse
    {
        $q->loadMissing('creator:id,name');

        return response()->json(['data' => $this->summary($q) + [
            'lead_id' => $q->lead_id, 'phone' => $q->phone, 'items' => $q->items, 'notes' => $q->notes, 'created_by' => $q->creator?->name,
            'answered_at' => $q->answered_at?->toIso8601String(), 'accepted_name' => $q->accepted_name, 'decline_reason' => $q->decline_reason,
            'url' => $q->status === 'draft' ? null : $q->url(),
        ]]);
    }
}
