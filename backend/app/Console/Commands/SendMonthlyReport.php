<?php

namespace App\Console\Commands;

use App\Models\SiteSetting;
use App\Services\Reports\MonthlyReport;
use Carbon\CarbonImmutable;
use Illuminate\Console\Command;

/** On the 1st of each month: last month's website results by email. */
class SendMonthlyReport extends Command
{
    protected $signature = 'app:send-monthly-report';

    protected $description = 'Email last month’s website results to management';

    public function handle(): int
    {
        $to = MonthlyReport::recipients();
        if (SiteSetting::where('key', 'reports.monthly_enabled')->first()?->value !== true || $to === []) {
            $this->info('The monthly report is switched off.');

            return self::SUCCESS;
        }
        MonthlyReport::send(CarbonImmutable::now(config('app.timezone'))->startOfMonth()->subMonthNoOverflow(), $to);
        $this->info('Monthly report sent.');

        return self::SUCCESS;
    }
}
