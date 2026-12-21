<?php

namespace App\Services\Sales;

use App\Jobs\SendSmsAlert;
use App\Mail\PortalNotice;
use App\Models\SiteSetting;
use App\Services\Support\TicketService;
use Illuminate\Support\Facades\Mail;

/** Tells the sales team about something important, by email and (if switched on) SMS. Never fails the request. */
final class SalesAlert
{
    /** @param array<int, string|null> $lines */
    public static function send(string $subject, string $heading, array $lines, string $button, string $adminPath, ?string $smsKind = null, string $name = '', ?string $phone = null): void
    {
        try {
            $staff = array_values(array_filter((array) SiteSetting::where('key', 'notifications.enquiry_recipients')->first()?->value));
            if ($staff) {
                Mail::to($staff)->queue(new PortalNotice($subject, $heading, array_values(array_filter($lines)), $button, TicketService::front($adminPath)));
            }
            if ($smsKind) {
                SendSmsAlert::forLead($smsKind, $name, $phone);
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
