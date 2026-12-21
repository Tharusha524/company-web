<?php

namespace App\Console\Commands;

use App\Services\Newsletter\NewsletterSender;
use Illuminate\Console\Command;

/** Every minute: starts scheduled newsletters and sends the next small batch. */
class SendNewsletters extends Command
{
    protected $signature = 'app:send-newsletters';

    protected $description = 'Send the next batch of newsletter emails';

    public function handle(): int
    {
        $sent = NewsletterSender::run(max(1, (int) config('services.newsletter.per_minute')));
        $this->info("Sent {$sent} newsletter emails.");

        return self::SUCCESS;
    }
}
