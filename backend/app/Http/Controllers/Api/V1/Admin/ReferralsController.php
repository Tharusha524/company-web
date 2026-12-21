<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Referral;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Businesses recommended by customers, and whether the thank-you reward was given. */
class ReferralsController extends Controller
{
    public function index(): JsonResponse
    {
        Gate::authorize('enquiries.view');
        $all = Referral::where('is_spam', false)->with(['lead:id,stage,value', 'product:id,name', 'customer:id,company'])->latest()->limit(500)->get();

        return response()->json([
            'data' => $all->map(fn (Referral $r) => $this->present($r)),
            'totals' => ['all' => $all->count(), 'won' => $all->filter(fn ($r) => $r->lead?->stage === 'won')->count(), 'reward_due' => $all->filter(fn ($r) => $r->progress() === 'won')->count()],
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('enquiries.manage');
        $r = Referral::findOrFail($id);
        $data = $request->validate(['reward_status' => ['required', Rule::in(['none', 'given'])], 'reward_note' => ['nullable', 'string', 'max:191']]);
        $r->update([
            'reward_status' => $data['reward_status'],
            'reward_note' => isset($data['reward_note']) ? strip_tags($data['reward_note']) : null,
            'rewarded_at' => $data['reward_status'] === 'given' ? ($r->rewarded_at ?? now()) : null,
        ]);
        ActivityLogger::log('referral_reward', $r, "Reward for {$r->referrer_name}: {$data['reward_status']}");

        return response()->json(['data' => $this->present($r->load(['lead:id,stage,value', 'product:id,name', 'customer:id,company']))]);
    }

    /** @return array<string, mixed> */
    private function present(Referral $r): array
    {
        return [
            'id' => $r->id, 'name' => $r->name, 'phone' => $r->phone, 'email' => $r->email, 'company' => $r->company, 'message' => $r->message,
            'product' => $r->product?->name, 'lead_id' => $r->lead_id, 'progress' => $r->progress(),
            'referrer' => ['name' => $r->referrer_name, 'phone' => $r->referrer_phone, 'email' => $r->referrer_email, 'customer_id' => $r->customer_id, 'company' => $r->customer?->company],
            'reward_status' => $r->reward_status, 'reward_note' => $r->reward_note, 'rewarded_at' => $r->rewarded_at?->toIso8601String(), 'created_at' => $r->created_at->toIso8601String(),
        ];
    }
}
