<?php

namespace App\Services\Sales;

use App\Models\Lead;
use Illuminate\Database\Eloquent\Model;

/**
 * Connects every website request to a lead in the sales pipeline. The same person
 * (same email) asking again joins their existing open lead instead of creating a new one.
 */
final class LeadService
{
    /**
     * @param  Model&object{email: string, name: string, phone: ?string, company: ?string}  $submission
     */
    public static function attach(Model $submission, string $source, ?int $productId = null): Lead
    {
        $lead = Lead::query()
            ->where('email', mb_strtolower($submission->email))
            ->whereIn('stage', Lead::OPEN_STAGES)
            ->latest('id')
            ->first();

        if (! $lead) {
            $lead = Lead::create([
                'name' => $submission->name,
                'email' => mb_strtolower($submission->email),
                'phone' => $submission->phone,
                'company' => $submission->company ?? null,
                'source' => $source,
                'product_id' => $productId,
                'stage' => 'new',
                'last_activity_at' => now(),
            ]);
        } else {
            // Fill in details the person did not give before; never overwrite staff edits.
            $lead->fill(array_filter([
                'phone' => $lead->phone ?: $submission->phone,
                'company' => $lead->company ?: ($submission->company ?? null),
                'product_id' => $lead->product_id ?: $productId,
            ]));
            $lead->last_activity_at = now();
            $lead->save();
        }

        $submission->forceFill(['lead_id' => $lead->id])->save();

        return $lead;
    }
}
