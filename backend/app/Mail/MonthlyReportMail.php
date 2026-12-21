<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Monthly website results for management. */
class MonthlyReportMail extends Mailable
{
    use Queueable;

    /** @param array<string, mixed> $report */
    public function __construct(public array $report) {}

    public function envelope(): Envelope
    {
        $n = $this->report['now'];

        return new Envelope(subject: "Website report {$this->report['month']}: {$n['visitors']} visitors, {$n['new_leads']} new customers, {$n['won']} won");
    }

    public function content(): Content
    {
        $labels = [
            'visitors' => 'Website visitors', 'enquiries' => 'Messages and quote requests', 'whatsapp' => 'New WhatsApp chats', 'demos' => 'Demos booked',
            'new_leads' => 'New possible customers', 'won' => 'Deals won', 'won_value' => 'Value of deals won (LKR)',
            'tickets_closed' => 'Support requests solved', 'rating' => 'Support rating (out of 5)', 'subscribers' => 'New newsletter subscribers',
        ];

        return new Content(markdown: 'mail.monthly-report', with: [
            'r' => $this->report,
            'rows' => collect($labels)->map(fn ($label, $key) => [
                'label' => $label,
                'now' => self::show($this->report['now'][$key]),
                'before' => self::show($this->report['before'][$key]),
            ])->values()->all(),
            'url' => rtrim((string) config('app.frontend_url'), '/').'/admin/statistics',
        ]);
    }

    private static function show(int|float|null $v): string
    {
        return $v === null ? '—' : number_format($v, is_float($v) && floor($v) !== $v ? 1 : 0);
    }
}
