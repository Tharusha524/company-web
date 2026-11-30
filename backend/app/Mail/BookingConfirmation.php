<?php

namespace App\Mail;

use App\Models\Booking;
use App\Models\SiteSetting;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Attachment;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Sent to the customer when a booking is made or cancelled; includes a calendar file. */
class BookingConfirmation extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Booking $booking, public bool $cancelled = false) {}

    public function envelope(): Envelope
    {
        $what = $this->booking->type === 'training' ? 'training session' : 'demo';

        return new Envelope(subject: $this->cancelled
            ? "Your {$what} has been cancelled — DIO Solutions"
            : "Your {$what} is booked: {$this->booking->starts_at->format('D j M, g:i a')} — DIO Solutions");
    }

    public function content(): Content
    {
        $settings = SiteSetting::whereIn('key', ['contact.phone', 'contact.email', 'contact.address'])->pluck('value', 'key');

        return new Content(markdown: 'mail.booking-confirmation', with: [
            'booking' => $this->booking,
            'cancelled' => $this->cancelled,
            'manageUrl' => rtrim((string) config('app.frontend_url', config('app.url')), '/').'/booking/'.$this->booking->token,
            'phone' => $settings['contact.phone'] ?? null,
            'email' => $settings['contact.email'] ?? null,
        ]);
    }

    /** @return array<int, Attachment> */
    public function attachments(): array
    {
        return $this->cancelled ? [] : [
            Attachment::fromData(fn () => self::ics($this->booking), 'dio-booking.ics')->withMime('text/calendar'),
        ];
    }

    public static function ics(Booking $b): string
    {
        $fmt = fn ($d) => $d->clone()->utc()->format('Ymd\THis\Z');
        $title = $b->type === 'training' ? 'DIO Solutions training' : 'DIO Solutions demo';
        $where = ['online' => 'Online (link will be sent)', 'onsite' => 'At your business', 'phone' => 'Phone call'][$b->mode] ?? $b->mode;

        return implode("\r\n", [
            'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//DIO Solutions//Website//EN', 'METHOD:PUBLISH',
            'BEGIN:VEVENT',
            'UID:booking-'.$b->id.'@dio.lk',
            'DTSTAMP:'.$fmt(now()),
            'DTSTART:'.$fmt($b->starts_at),
            'DTEND:'.$fmt($b->starts_at->clone()->addMinutes($b->duration_minutes)),
            'SUMMARY:'.$title,
            'LOCATION:'.$where,
            'END:VEVENT', 'END:VCALENDAR', '',
        ]);
    }
}
