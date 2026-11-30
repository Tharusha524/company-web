<?php

namespace App\Console\Commands;

use App\Mail\FollowUpReminder;
use App\Models\Lead;
use App\Models\SiteSetting;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

/**
 * Each morning, emails staff the leads whose follow-up date has arrived:
 * to the assigned person, or to the enquiry recipients when nobody is assigned.
 */
class SendFollowUpReminders extends Command
{
    protected $signature = 'app:send-follow-up-reminders';

    protected $description = 'Email staff about sales leads that are due for a follow-up today';

    public function handle(): int
    {
        $due = Lead::query()
            ->with(['assignee:id,name,email,is_active', 'product:id,name'])
            ->whereIn('stage', Lead::OPEN_STAGES)
            ->whereDate('follow_up_at', '<=', today())
            ->where(fn ($q) => $q->whereNull('reminded_on')->orWhereDate('reminded_on', '<', today()))
            ->orderBy('follow_up_at')
            ->get();

        if ($due->isEmpty()) {
            $this->info('No follow-ups due.');

            return self::SUCCESS;
        }

        $fallback = array_filter((array) SiteSetting::where('key', 'notifications.enquiry_recipients')->first()?->value);
        $groups = $due->groupBy(fn (Lead $l) => $l->assignee && $l->assignee->is_active ? $l->assignee->email : '');

        foreach ($groups as $email => $leads) {
            $to = $email !== '' ? [$email] : $fallback;
            if ($to) {
                Mail::to($to)->send(new FollowUpReminder($leads->all()));
            }
        }

        Lead::whereKey($due->modelKeys())->update(['reminded_on' => today()]);
        $this->info("Sent reminders for {$due->count()} leads.");

        return self::SUCCESS;
    }
}
