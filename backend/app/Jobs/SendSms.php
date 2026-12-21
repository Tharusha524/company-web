<?php

namespace App\Jobs;

use App\Services\Sms\SmsSender;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/** One SMS to a customer (for example a renewal reminder). */
class SendSms implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [60, 300];

    public function __construct(public string $phone, public string $message) {}

    public function handle(): void
    {
        SmsSender::send([$this->phone], $this->message);
    }
}
