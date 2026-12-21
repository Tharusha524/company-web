<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\BrochureRequest;
use App\Models\ContactEnquiry;
use App\Models\Lead;
use App\Models\Quotation;
use App\Models\QuoteRequest;
use App\Models\Referral;
use App\Models\WebinarRegistration;
use App\Support\ActivityLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Sales pipeline: every potential customer and where they are (New → Won/Lost). */
class LeadsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('enquiries.view');
        $f = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'assigned' => ['nullable', 'in:me'],
            'closed_days' => ['nullable', 'integer', 'min:1', 'max:365'],
        ]);

        $leads = Lead::query()
            ->with(['product:id,name', 'assignee:id,name'])
            // Won/lost leads stay on the board for a while, then drop off.
            ->where(fn (Builder $q) => $q->whereIn('stage', Lead::OPEN_STAGES)
                ->orWhere('updated_at', '>=', now()->subDays($f['closed_days'] ?? 30)))
            ->when(($f['assigned'] ?? null) === 'me', fn (Builder $q) => $q->where('assigned_to', $request->user()->id))
            ->when($f['search'] ?? null, function (Builder $q, string $s) {
                $like = '%'.addcslashes($s, '%_\\').'%';
                $q->where(fn (Builder $w) => $w->where('name', 'like', $like)->orWhere('email', 'like', $like)
                    ->orWhere('company', 'like', $like)->orWhere('phone', 'like', $like));
            })
            ->orderByRaw('follow_up_at IS NULL, follow_up_at')
            ->latest('last_activity_at')
            ->limit(500)
            ->get();

        $open = Lead::whereIn('stage', Lead::OPEN_STAGES);

        return response()->json([
            'data' => $leads->map(fn (Lead $l) => $this->summary($l)),
            'totals' => [
                'open' => (clone $open)->count(),
                'open_value' => (float) (clone $open)->sum('value'),
                'due' => (clone $open)->whereDate('follow_up_at', '<=', today())->count(),
                'won_this_month' => Lead::where('stage', 'won')->where('won_at', '>=', now()->startOfMonth())->count(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        Gate::authorize('enquiries.view');
        $lead = Lead::with(['product:id,name', 'assignee:id,name', 'notes.user:id,name'])->findOrFail($id);

        // Everything this person sent us, newest first.
        $timeline = collect()
            ->concat(ContactEnquiry::where('lead_id', $id)->get()->map(fn ($e) => ['kind' => 'enquiry', 'id' => $e->id, 'at' => $e->created_at, 'title' => $e->subject ?: 'Message', 'text' => $e->message, 'link' => "/admin/inbox/enquiries/{$e->id}"]))
            ->concat(QuoteRequest::where('lead_id', $id)->with('product:id,name')->get()->map(fn ($q) => ['kind' => 'quote', 'id' => $q->id, 'at' => $q->created_at, 'title' => 'Quote request'.($q->product ? ': '.$q->product->name : ''), 'text' => $q->description, 'link' => "/admin/inbox/quotes/{$q->id}"]))
            ->concat(BrochureRequest::where('lead_id', $id)->with('product:id,name')->get()->map(fn ($b) => ['kind' => 'brochure', 'id' => $b->id, 'at' => $b->created_at, 'title' => 'Downloaded brochure'.($b->product ? ': '.$b->product->name : ''), 'text' => null, 'link' => null]))
            ->concat(Booking::where('lead_id', $id)->get()->map(fn ($b) => ['kind' => 'booking', 'id' => $b->id, 'at' => $b->created_at, 'title' => ucfirst($b->type).' booked for '.$b->starts_at->format('D j M Y, g:i a').($b->status !== 'confirmed' ? " ({$b->status})" : ''), 'text' => $b->notes, 'link' => '/admin/bookings']))
            ->concat(Quotation::where('lead_id', $id)->get()->map(fn ($q) => ['kind' => 'quotation', 'id' => $q->id, 'at' => $q->sent_at ?? $q->created_at, 'title' => "Quotation {$q->number} (".($q->isExpired() ? 'expired' : $q->status).')', 'text' => "{$q->title} — {$q->currency} ".number_format((float) $q->amount, 2), 'link' => "/admin/quotations/{$q->id}"]))
            ->concat(Referral::where('lead_id', $id)->get()->map(fn ($r) => ['kind' => 'referral', 'id' => $r->id, 'at' => $r->created_at, 'title' => "Recommended by {$r->referrer_name}", 'text' => $r->message, 'link' => '/admin/referrals']))
            ->concat(WebinarRegistration::where('lead_id', $id)->with('webinar:id,title')->get()->map(fn ($w) => ['kind' => 'webinar', 'id' => $w->id, 'at' => $w->created_at, 'title' => 'Registered for workshop: '.$w->webinar?->title, 'text' => null, 'link' => null]))
            ->sortByDesc('at')
            ->values()
            ->map(fn ($t) => [...$t, 'at' => $t['at']?->toIso8601String()]);

        return response()->json(['data' => $this->summary($lead) + [
            'timeline' => $timeline,
            'notes' => $lead->notes->map(fn ($n) => ['id' => $n->id, 'body' => $n->body, 'user' => $n->user?->name, 'created_at' => $n->created_at->toIso8601String()]),
        ]]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('enquiries.manage');
        $lead = Lead::findOrFail($id);

        $data = $request->validate([
            'stage' => ['sometimes', Rule::in(Lead::STAGES)],
            'value' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:9999999999'],
            'follow_up_at' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'assigned_to' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
            'name' => ['sometimes', 'string', 'max:150'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:40'],
            'company' => ['sometimes', 'nullable', 'string', 'max:191'],
        ]);
        if (array_key_exists('follow_up_at', $data)) {
            $data['reminded_on'] = null; // a new date earns a new reminder
        }

        $before = $lead->stage;
        $lead->update(array_map(fn ($v) => is_string($v) ? strip_tags($v) : $v, $data));

        if ($before !== $lead->stage) {
            ActivityLogger::log('lead_stage_changed', $lead, "Lead {$lead->name}: {$before} → {$lead->stage}");
        }

        return $this->show($id);
    }

    public function addNote(Request $request, int $id): JsonResponse
    {
        Gate::authorize('enquiries.manage');
        $lead = Lead::findOrFail($id);
        $data = $request->validate(['body' => ['required', 'string', 'max:5000']]);
        $lead->notes()->create(['user_id' => $request->user()->id, 'body' => strip_tags($data['body'])]);
        $lead->touch();

        return $this->show($id);
    }

    /** @return array<string, mixed> */
    private function summary(Lead $l): array
    {
        return [
            'id' => $l->id,
            'name' => $l->name,
            'email' => $l->email,
            'phone' => $l->phone,
            'company' => $l->company,
            'source' => $l->source,
            'ad' => $l->ad_source ? ['source' => $l->ad_source, 'campaign' => $l->ad_campaign] : null,
            'stage' => $l->stage,
            'value' => $l->value !== null ? (float) $l->value : null,
            'follow_up_at' => $l->follow_up_at?->toDateString(),
            'product' => $l->product?->name,
            'assigned_to' => $l->assigned_to,
            'assignee' => $l->assignee?->name,
            'last_activity_at' => $l->last_activity_at?->toIso8601String(),
            'created_at' => $l->created_at->toIso8601String(),
        ];
    }
}
