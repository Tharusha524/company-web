<?php

namespace App\Services\Sales;

use App\Models\Product;
use App\Models\Referral;
use App\Models\SiteSetting;

/** Saves a recommendation, puts the friend in the sales pipeline and tells the sales team. */
final class ReferralService
{
    public static function enabled(): bool
    {
        return SiteSetting::where('key', 'referrals.enabled')->first()?->value === true;
    }

    /** @param array<string, mixed> $fields */
    public static function create(array $fields, ?string $productSlug, bool $spam = false): Referral
    {
        foreach (['name', 'company', 'message', 'referrer_name'] as $f) {
            $fields[$f] = isset($fields[$f]) ? trim(strip_tags((string) $fields[$f])) ?: null : null;
        }
        $referral = Referral::create($fields + [
            'product_id' => $productSlug ? Product::published()->where('slug', $productSlug)->value('id') : null,
            'is_spam' => $spam,
            'consent_at' => now(),
            'ip_address' => request()->ip(),
            'user_agent' => substr((string) request()->userAgent(), 0, 500),
        ]);
        if (! $spam) {
            LeadService::attach($referral, 'referral', $referral->product_id);
            SalesAlert::send(
                "New recommended customer: {$referral->name}", 'Someone recommended DIO Solutions',
                [
                    "**{$referral->name}**".($referral->company ? " ({$referral->company})" : '').' — '.$referral->phone,
                    'Recommended by '.$referral->referrer_name.($referral->product ? '. Interested in: '.$referral->product->name : '').'.',
                    $referral->message,
                ],
                'Open recommendations', '/admin/referrals', 'recommended customer', $referral->name, $referral->phone,
            );
        }

        return $referral;
    }
}
