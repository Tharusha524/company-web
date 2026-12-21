<?php

namespace App\Services\Sales;

use App\Models\Lead;
use App\Services\Analytics\AdSource;
use Illuminate\Database\Eloquent\Model;

/**
 * Connects every website request to a lead in the sales pipeline. The same person
 * (same email) asking again joins their existing open lead instead of creating a new one.
 */
final class LeadService
{
    /**
     * @param  Model&object{email: ?string, name: string, phone: ?string, company: ?string}  $submission
     */
    public static function attach(Model $submission, string $source, ?int $productId = null): Lead
    {
        $email = $submission->email ? mb_strtolower($submission->email) : null;
        $lead = $email
            ? Lead::query()->where('email', $email)->whereIn('stage', Lead::OPEN_STAGES)->latest('id')->first()
            : self::openByPhone($submission->phone);
        // Advertisement the visitor clicked, sent along by the website form.
        $ad = AdSource::parse(request()->input('campaign'));
        $adFields = $ad ? ['ad_source' => $ad['source'], 'ad_medium' => $ad['medium'] ?: null, 'ad_campaign' => $ad['campaign'] ?: null] : [];

        if (! $lead) {
            $lead = Lead::create([
                'name' => $submission->name,
                'email' => $email,
                'phone' => $submission->phone,
                'company' => $submission->company ?? null,
                'source' => $source,
                'product_id' => $productId,
                'stage' => 'new',
                'last_activity_at' => now(),
            ] + $adFields);
        } else {
            // Fill in details the person did not give before; never overwrite staff edits.
            $lead->fill(array_filter([
                'phone' => $lead->phone ?: $submission->phone,
                'company' => $lead->company ?: ($submission->company ?? null),
                'product_id' => $lead->product_id ?: $productId,
            ]));
            if (! $lead->ad_source) {
                $lead->fill($adFields);
            }
            $lead->last_activity_at = now();
            $lead->save();
        }

        $submission->forceFill(['lead_id' => $lead->id])->save();

        return $lead;
    }

    /** Open lead with the same phone number, however it was typed (077…, +94 77…). */
    public static function openByPhone(?string $phone): ?Lead
    {
        $tail = substr(preg_replace('/\D+/', '', (string) $phone) ?? '', -9);
        if (strlen($tail) < 9) {
            return null;
        }

        return Lead::query()
            ->whereIn('stage', Lead::OPEN_STAGES)
            ->whereRaw("REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(phone, ' ', ''), '-', ''), '+', ''), '(', ''), ')', '') LIKE ?", ['%'.$tail])
            ->latest('id')->first();
    }
}
