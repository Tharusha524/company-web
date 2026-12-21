<?php

namespace App\Console\Commands;

use App\Jobs\SendSms;
use App\Mail\PortalNotice;
use App\Models\CustomerSystem;
use App\Models\SiteSetting;
use App\Services\Sms\SmsSender;
use App\Services\Support\TicketService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Mail;

/** Tells customers 30, 7 and 1 day before their plan ends, and gives staff the same list. */
class SendRenewalReminders extends Command
{
    private const NOTICES = [1, 7, 30];

    protected $signature = 'app:send-renewal-reminders';

    protected $description = 'Remind customers about plans that are ending soon';

    public function handle(): int
    {
        $s = SiteSetting::whereIn('key', ['renewals.enabled', 'renewals.sms'])->get()->keyBy('key');
        if (($s['renewals.enabled'] ?? null)?->value !== true) {
            $this->info('Renewal reminders are switched off.');

            return self::SUCCESS;
        }
        $sms = ($s['renewals.sms'] ?? null)?->value === true && SmsSender::isConfigured();

        $due = CustomerSystem::query()
            ->with(['customer', 'product:id,name'])
            ->where('status', 'active')
            ->whereBetween('renews_on', [today()->toDateString(), today()->addDays(30)->endOfDay()])
            ->whereHas('customer', fn ($q) => $q->where('is_active', true))
            ->orderBy('renews_on')
            ->get();

        $staffLines = [];
        foreach ($due as $system) {
            $days = (int) today()->diffInDays($system->renews_on->startOfDay());
            $notice = collect(self::NOTICES)->first(fn ($n) => $days <= $n);
            if ($system->renewal_notice_days !== null && $system->renewal_notice_days <= $notice) {
                continue; // this reminder already went out
            }
            $system->update(['renewal_notice_days' => $notice]);

            $date = $system->renews_on->format('j F Y');
            $when = match ($days) { 0 => 'today', 1 => 'tomorrow', default => "in {$days} days" };
            $customer = $system->customer;
            Mail::to($customer->email)->queue(new PortalNotice(
                "Your {$system->name} plan ends {$when}", 'Time to renew your plan',
                array_values(array_filter(["**{$system->name}**".($system->plan ? " ({$system->plan})" : ''), "Your plan ends {$when}, on {$date}. Renew it to keep your support and updates without a break."])),
                'Ask to renew', TicketService::front('/portal/support/new?subject='.rawurlencode("Renew: {$system->name}")),
            ));
            if ($sms && $customer->phone) {
                SendSms::dispatch($customer->phone, "DIO Solutions: your {$system->name} plan ends on {$date}. Sign in at ".TicketService::front('/portal').' or call us to renew.');
            }
            $staffLines[] = "**{$customer->company}**: {$system->name} ends {$when} ({$date}). Contact: ".($customer->phone ?: $customer->email);
        }

        if ($staffLines && ($staff = TicketService::staffEmails())) {
            $n = count($staffLines);
            Mail::to($staff)->queue(new PortalNotice("{$n} ".($n === 1 ? 'plan ends' : 'plans end').' soon', 'Plans that end soon', [...$staffLines, 'These customers have been reminded by email.'], 'Open customers', TicketService::front('/admin/customers')));
        }
        $this->info('Sent '.count($staffLines).' renewal reminders.');

        return self::SUCCESS;
    }
}
