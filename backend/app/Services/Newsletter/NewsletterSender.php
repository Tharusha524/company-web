<?php

namespace App\Services\Newsletter;

use App\Mail\NewsletterMail;
use App\Models\NewsletterCampaign;
use App\Models\NewsletterDelivery;
use App\Models\NewsletterSubscriber;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

/**
 * Sends newsletters in small batches (shared hosting limits how many emails can go out at once).
 * Each person has one delivery row per newsletter, so a restart can never send it twice.
 */
final class NewsletterSender
{
    /** Creates the list of people to send to and marks the newsletter as "sending". */
    public static function start(NewsletterCampaign $campaign): void
    {
        DB::transaction(function () use ($campaign) {
            $claimed = NewsletterCampaign::whereKey($campaign->id)->whereIn('status', ['draft', 'scheduled'])->update(['status' => 'sending']);
            if ($claimed === 0) {
                return; // already started
            }
            NewsletterDelivery::insertUsing(
                ['newsletter_campaign_id', 'newsletter_subscriber_id', 'status'],
                NewsletterSubscriber::query()->where('status', 'subscribed')
                    ->selectRaw('? as newsletter_campaign_id, id, ? as status', [$campaign->id, 'waiting']),
            );
        });
        $campaign->refresh();
    }

    /** Sends the next batch. Returns how many emails went out. */
    public static function run(int $limit): int
    {
        foreach (NewsletterCampaign::where('status', 'scheduled')->where('scheduled_at', '<=', now())->get() as $due) {
            self::start($due);
        }

        $sent = 0;
        foreach (NewsletterCampaign::where('status', 'sending')->orderBy('id')->get() as $campaign) {
            $batch = NewsletterDelivery::where('newsletter_campaign_id', $campaign->id)->where('status', 'waiting')
                ->with('subscriber')->orderBy('id')->limit($limit - $sent)->get();

            foreach ($batch as $delivery) {
                // Claim first: if the server stops here, this person is never emailed twice.
                if (NewsletterDelivery::whereKey($delivery->id)->where('status', 'waiting')->update(['status' => 'sent', 'sent_at' => now()]) === 0) {
                    continue;
                }
                if ($delivery->subscriber->status !== 'subscribed') {
                    $delivery->update(['status' => 'skipped', 'sent_at' => null]); // unsubscribed in the meantime

                    continue;
                }
                try {
                    Mail::to($delivery->subscriber->email)->send(new NewsletterMail($campaign, $delivery->subscriber));
                    $sent++;
                } catch (\Throwable $e) {
                    report($e);
                    $delivery->update(['status' => 'failed', 'sent_at' => null]);
                }
            }

            if (! NewsletterDelivery::where('newsletter_campaign_id', $campaign->id)->where('status', 'waiting')->exists()) {
                $campaign->update(['status' => 'sent', 'sent_at' => now()]);
            }
            if ($sent >= $limit) {
                break;
            }
        }

        return $sent;
    }
}
