<?php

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

// Privacy retention: delete expired enquiries, applications and their files.
Schedule::command('app:prune-submissions')->dailyAt('02:30');

// Housekeeping.
Schedule::command('queue:prune-failed --hours=720')->daily();
Schedule::command('auth:clear-resets')->everyFifteenMinutes();
