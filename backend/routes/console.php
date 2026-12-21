<?php

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

/*
| CyberPanel has no permanent queue worker, so ONE cron entry runs everything:
|   * * * * * php /home/<site>/backend/artisan schedule:run >> /dev/null 2>&1
| (added through CyberPanel → Cron Jobs; no SSH needed)
*/

// Process queued emails each minute, then exit (works on shared hosting).
Schedule::command('queue:work --stop-when-empty --max-time=50 --tries=3')
    ->everyMinute()
    ->withoutOverlapping(5);

// Heartbeat: lets the setup page confirm the cron job is running.
Schedule::call(fn () => \Illuminate\Support\Facades\Cache::put('cron:last-run', now()->toIso8601String(), 86400))->name('cron-heartbeat')->everyMinute();

// Scheduled publishing: show content the minute its publish time arrives.
Schedule::command('app:publish-scheduled')->everyMinute();
// WhatsApp bot: answer any message the instant reply missed.
Schedule::command('app:whatsapp-catch-up')->everyMinute()->withoutOverlapping(5);

// Newsletter: next small batch. Online workshops: reminders one day and one hour before.
Schedule::command('app:send-newsletters')->everyMinute()->withoutOverlapping(10);
Schedule::command('app:send-webinar-reminders')->everyTenMinutes();

// Customers whose plan ends soon; last month's results for management.
Schedule::command('app:send-renewal-reminders')->dailyAt('08:30');
Schedule::command('app:send-monthly-report')->monthlyOn(1, '08:00');

// Sales: morning email listing customers due for a follow-up call.
Schedule::command('app:send-follow-up-reminders')->dailyAt('07:30');

// Privacy retention: delete expired enquiries, applications and their files.
Schedule::command('app:prune-submissions')->dailyAt('02:30');

// Housekeeping.
Schedule::command('queue:prune-failed --hours=720')->daily();
Schedule::command('auth:clear-resets')->everyFifteenMinutes();

// Visitor statistics: the anonymous same-day visitor hashes are only needed for one day.
Schedule::call(fn () => DB::table('analytics_visitors')
    ->where('date', '<', now(config('app.timezone'))->subDays(2)->toDateString())
    ->delete())->name('prune-analytics-visitors')->dailyAt('03:00');
