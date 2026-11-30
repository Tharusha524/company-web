<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Simple branded email for portal events (tickets, invoices, payments, training). */
class PortalNotice extends Mailable
{
    use Queueable;

    /** @param array<int, string> $lines */
    public function __construct(
        public string $subjectLine,
        public string $heading,
        public array $lines,
        public ?string $buttonText = null,
        public ?string $buttonUrl = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->subjectLine);
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.portal-notice');
    }
}
