<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Quotation;
use App\Services\Sales\SalesAlert;
use App\Models\SiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/** The customer's side of an online quotation. The 40-character link is the key. */
class QuotationController extends Controller
{
    public function show(Request $request, string $token): JsonResponse
    {
        $q = $this->find($token);
        // Staff looking at the customer's page must not count as "opened by the customer".
        if (! $request->boolean('preview') && $q->status === 'sent') {
            $q->forceFill(['view_count' => $q->view_count + 1, 'last_viewed_at' => now(), 'first_viewed_at' => $q->first_viewed_at ?? now()])->saveQuietly();
        }

        return $this->present($q);
    }

    public function accept(Request $request, string $token): JsonResponse
    {
        $q = $this->find($token);
        $data = $request->validate(['name' => ['required', 'string', 'min:2', 'max:150'], 'agree' => ['accepted']], ['agree.accepted' => 'Please tick the box to accept.']);
        $this->answer($q, ['status' => 'accepted', 'accepted_name' => trim(strip_tags($data['name']))]);

        $q->lead?->update(['stage' => 'won', 'value' => $q->amount, 'last_activity_at' => now()]);
        SalesAlert::send("Quotation accepted: {$q->number}", 'A customer accepted a quotation',
            ["**{$q->name}**".($q->company ? " ({$q->company})" : '')." accepted **{$q->title}**.", "Amount: {$q->currency} ".number_format((float) $q->amount, 2), 'Contact: '.($q->phone ?: $q->email)],
            'Open the quotation', "/admin/quotations/{$q->id}", 'accepted quotation', $q->name, $q->phone);

        return $this->present($q);
    }

    public function decline(Request $request, string $token): JsonResponse
    {
        $q = $this->find($token);
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:1000']]);
        $reason = trim(strip_tags($data['reason'] ?? '')) ?: null;
        $this->answer($q, ['status' => 'declined', 'decline_reason' => $reason]);

        // The sale may still be saved, so the lead stays open for a follow-up call.
        $q->lead?->update(['last_activity_at' => now()]);
        SalesAlert::send("Quotation declined: {$q->number}", 'A customer declined a quotation',
            ["**{$q->name}**".($q->company ? " ({$q->company})" : '')." declined **{$q->title}**.", $reason ? "Reason: {$reason}" : 'No reason given.', 'Contact: '.($q->phone ?: $q->email)],
            'Open the quotation', "/admin/quotations/{$q->id}");

        return $this->present($q);
    }

    /** @param array<string, mixed> $fields */
    private function answer(Quotation $q, array $fields): void
    {
        if ($q->isExpired()) {
            throw ValidationException::withMessages(['quotation' => 'This quotation has expired. Please ask us for a new one.']);
        }
        // Only a quotation that is still waiting can be answered, and only once.
        $done = Quotation::whereKey($q->id)->where('status', 'sent')->update($fields + ['answered_at' => now(), 'answer_ip' => request()->ip(), 'updated_at' => now()]);
        if ($done === 0) {
            throw ValidationException::withMessages(['quotation' => 'This quotation was already answered.']);
        }
        $q->refresh();
    }

    private function find(string $token): Quotation
    {
        abort_unless(preg_match('/^[A-Za-z0-9]{40}$/', $token) === 1, 404);

        return Quotation::where('token', $token)->where('status', '!=', 'draft')->firstOrFail();
    }

    private function present(Quotation $q): JsonResponse
    {
        $s = SiteSetting::whereIn('key', ['contact.phone', 'contact.email'])->get()->keyBy('key');

        return response()->json(['data' => [
            'number' => $q->number, 'title' => $q->title, 'name' => $q->name, 'company' => $q->company,
            'items' => $q->items, 'amount' => (float) $q->amount, 'currency' => $q->currency, 'notes' => $q->notes,
            'valid_until' => $q->valid_until?->toDateString(), 'sent_at' => $q->sent_at?->toIso8601String(),
            'status' => $q->isExpired() ? 'expired' : $q->status,
            'accepted_name' => $q->accepted_name, 'answered_at' => $q->answered_at?->toIso8601String(),
            'contact' => ['phone' => ($s['contact.phone'] ?? null)?->value, 'email' => ($s['contact.email'] ?? null)?->value],
        ]])->header('Cache-Control', 'no-store');
    }
}
