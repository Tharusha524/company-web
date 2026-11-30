<?php

namespace App\Mail;

use App\Models\Booking;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Tells staff about a new or cancelled booking. */
class BookingStaffNotice extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Booking $booking, public bool $cancelled = false) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: ($this->cancelled ? 'Booking cancelled: ' : 'New booking: ')
            .$this->booking->name.' — '.$this->booking->starts_at->format('D j M, g:i a'));
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.booking-staff', with: [
            'booking' => $this->booking,
            'cancelled' => $this->cancelled,
            'adminUrl' => rtrim((string) config('app.frontend_url', config('app.url')), '/').'/admin/bookings',
        ]);
    }
}
