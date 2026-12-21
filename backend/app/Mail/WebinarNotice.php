<?php

namespace App\Mail;

use App\Models\Webinar;
use App\Models\WebinarRegistration;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Attachment;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Emails to people registered for an online workshop: registered, reminder, changed, cancelled. */
class WebinarNotice extends Mailable
{
    use Queueable, SerializesModels;

    /** @param 'registered'|'tomorrow'|'soon'|'changed'|'cancelled' $kind */
    public function __construct(public Webinar $webinar, public WebinarRegistration $registration, public string $kind) {}

    public function envelope(): Envelope
    {
        $t = $this->webinar->title;

        return new Envelope(subject: match ($this->kind) {
            'tomorrow' => "Reminder: {$t} is tomorrow",
            'soon' => "Starting soon: {$t}",
            'changed' => "New details: {$t}",
            'cancelled' => "Cancelled: {$t}",
            default => "You are registered: {$t}",
        });
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.webinar-notice', with: [
            'webinar' => $this->webinar,
            'kind' => $this->kind,
            'pageUrl' => rtrim((string) config('app.frontend_url'), '/').'/events/'.$this->webinar->slug,
        ]);
    }

    /** @return array<int, Attachment> */
    public function attachments(): array
    {
        return in_array($this->kind, ['registered', 'changed'], true)
            ? [Attachment::fromData(fn () => $this->ics(), 'dio-workshop.ics')->withMime('text/calendar')]
            : [];
    }

    private function ics(): string
    {
        $w = $this->webinar;
        $fmt = fn ($d) => $d->clone()->utc()->format('Ymd\THis\Z');
        $esc = fn (string $s) => str_replace(['\\', ';', ',', "\n", "\r"], ['\\\\', '\;', '\,', '\n', ''], $s);

        return implode("\r\n", [
            'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DIO Solutions//Website//EN', 'METHOD:PUBLISH',
            'BEGIN:VEVENT', 'UID:workshop-'.$w->id.'@dio.lk', 'DTSTAMP:'.$fmt(now()), 'DTSTART:'.$fmt($w->starts_at), 'DTEND:'.$fmt($w->endsAt()),
            'SUMMARY:'.$esc($w->title), 'LOCATION:'.($w->join_url ? $esc($w->join_url) : 'Online'), 'END:VEVENT', 'END:VCALENDAR', '',
        ]);
    }
}
