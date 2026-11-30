<?php

namespace App\Mail;

use App\Models\ContactEnquiry;
use App\Models\JobApplication;
use App\Models\QuoteRequest;
use App\Models\SiteSetting;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Automatic, branded "we received it" email to the visitor. */
class SubmissionConfirmation extends Mailable
{
    use Queueable;

    public function __construct(public ContactEnquiry|QuoteRequest|JobApplication $submission) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: match (true) {
            $this->submission instanceof JobApplication => 'We received your application — DIO Solutions',
            $this->submission instanceof QuoteRequest => 'We received your quote request — DIO Solutions',
            default => 'We received your message — DIO Solutions',
        });
    }

    public function content(): Content
    {
        $settings = SiteSetting::whereIn('key', ['contact.phone', 'contact.email', 'emails.reply_message', 'emails.reply_application'])->pluck('value', 'key');
        $isApplication = $this->submission instanceof JobApplication;
        // Wording set by staff in Admin → Settings → Customer emails (empty = built-in text).
        $custom = trim((string) (($settings[$isApplication ? 'emails.reply_application' : 'emails.reply_message'] ?? [])['en'] ?? ''));

        return new Content(markdown: 'mail.submission-confirmation', with: [
            'name' => $this->submission->name,
            'isApplication' => $isApplication,
            'custom' => $custom !== '' ? $custom : null,
            'phone' => $settings['contact.phone'] ?? null,
            'email' => $settings['contact.email'] ?? null,
        ]);
    }
}
