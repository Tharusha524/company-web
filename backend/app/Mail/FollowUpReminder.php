<?php

namespace App\Mail;

use App\Models\Lead;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Morning list of sales leads to call back today. */
class FollowUpReminder extends Mailable
{
    use Queueable;

    /** @param array<int, Lead> $leads */
    public function __construct(public array $leads) {}

    public function envelope(): Envelope
    {
        $n = count($this->leads);

        return new Envelope(subject: "Follow up today: {$n} ".($n === 1 ? 'customer' : 'customers').' — DIO website');
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.follow-up-reminder', with: [
            'leads' => $this->leads,
            'url' => rtrim((string) config('app.frontend_url', config('app.url')), '/').'/admin/pipeline',
        ]);
    }
}
