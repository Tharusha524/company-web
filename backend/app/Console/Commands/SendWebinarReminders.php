<?php

namespace App\Console\Commands;

use App\Mail\WebinarNotice;
use App\Models\Webinar;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

/** Reminds registered people one day and one hour before an online workshop. */
class SendWebinarReminders extends Command
{
    protected $signature = 'app:send-webinar-reminders';

    protected $description = 'Email reminders before online workshops';

    public function handle(): int
    {
        $sent = 0;
        foreach (Webinar::published()->where('starts_at', '>', now())->where('starts_at', '<=', now()->addDay())->get() as $webinar) {
            $soon = $webinar->starts_at->lte(now()->addMinutes(75));
            $column = $soon ? 'hour_reminder_at' : 'day_reminder_at';
            $webinar->registrations()->whereNull($column)->chunkById(100, function ($people) use ($webinar, $column, $soon, &$sent) {
                foreach ($people as $person) {
                    $person->update([$column => now()]);
                    // Someone who registered in the last few hours has just had the same details by email.
                    if (! $soon && $person->created_at->gt(now()->subHours(6))) {
                        continue;
                    }
                    Mail::to($person->email)->queue(new WebinarNotice($webinar, $person, $soon ? 'soon' : 'tomorrow'));
                    $sent++;
                }
            });
        }
        $this->info("Sent {$sent} workshop reminders.");

        return self::SUCCESS;
    }
}
