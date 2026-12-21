<?php

namespace App\Mail;

use App\Models\NewsletterCampaign;
use App\Models\NewsletterSubscriber;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Headers;

/** A newsletter to one person, with their own unsubscribe link. Without a subscriber it is a test email to staff. */
class NewsletterMail extends Mailable
{
    use Queueable;

    public function __construct(public NewsletterCampaign $campaign, public ?NewsletterSubscriber $subscriber = null) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: ($this->subscriber ? '' : '[TEST] ').$this->campaign->subject);
    }

    /** Lets Gmail and Outlook show their own "Unsubscribe" button. */
    public function headers(): Headers
    {
        return new Headers(text: $this->subscriber ? [
            'List-Unsubscribe' => '<'.rtrim((string) config('app.url'), '/').'/api/v1/newsletter/'.$this->subscriber->token.'/unsubscribe>',
            'List-Unsubscribe-Post' => 'List-Unsubscribe=One-Click',
        ] : []);
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.newsletter', with: [
            // One line, so the Markdown step leaves the editor's HTML as it is.
            'html' => preg_replace('/\s*\R\s*/', ' ', (string) clean($this->campaign->body, 'cms')),
            'unsubscribeUrl' => $this->subscriber?->link('unsubscribe'),
        ]);
    }
}
