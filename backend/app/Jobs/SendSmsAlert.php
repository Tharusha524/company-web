<?php

namespace App\Jobs;

use App\Models\SiteSetting;
use App\Services\Sms\SmsSender;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** Texts staff about a new lead. Separate from the email job, so one failing never blocks the other. */
class SendSmsAlert implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [60, 300];

    public function __construct(public string $message) {}

    public static function forLead(string $kind, string $name, ?string $phone): void
    {
        $settings = SiteSetting::whereIn('key', ['sms.enabled', 'sms.recipients'])->pluck('value', 'key');
        if (($settings['sms.enabled'] ?? false) !== true || empty($settings['sms.recipients']) || ! SmsSender::isConfigured()) {
            return;
        }

        $text = "DIO website: new {$kind} from ".mb_substr($name, 0, 60).($phone ? " ({$phone})" : '').'. Check the admin inbox.';
        self::dispatch($text)->afterCommit();
    }

    public function handle(): void
    {
        $recipients = (array) SiteSetting::where('key', 'sms.recipients')->value('value');
        if ($recipients !== []) {
            SmsSender::send($recipients, $this->message);
        }
    }
}
