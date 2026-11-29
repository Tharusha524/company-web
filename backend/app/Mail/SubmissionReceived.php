<?php

namespace App\Mail;

use App\Models\ContactEnquiry;
use App\Models\JobApplication;
use App\Models\QuoteRequest;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/** Internal notification to DIO staff. Files are never attached — staff open them in the admin panel. */
class SubmissionReceived extends Mailable
{
    use Queueable;

    public function __construct(public ContactEnquiry|QuoteRequest|JobApplication $submission) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: $this->label().' from '.$this->submission->name,
            replyTo: [new Address($this->submission->email, $this->submission->name)],
        );
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.submission-received', with: [
            'label' => $this->label(),
            'fields' => $this->fields(),
            'adminUrl' => rtrim(config('app.frontend_url'), '/').'/admin/'.$this->adminPath(),
        ]);
    }

    private function label(): string
    {
        return match (true) {
            $this->submission instanceof JobApplication => 'New job application',
            $this->submission instanceof QuoteRequest => 'New quote request',
            default => 'New contact enquiry',
        };
    }

    private function adminPath(): string
    {
        return match (true) {
            $this->submission instanceof JobApplication => 'applications/'.$this->submission->id,
            $this->submission instanceof QuoteRequest => 'quotes/'.$this->submission->id,
            default => 'enquiries/'.$this->submission->id,
        };
    }

    /** @return array<string, string|null> */
    private function fields(): array
    {
        $s = $this->submission;
        $common = ['Name' => $s->name, 'Email' => $s->email, 'Phone' => $s->phone];

        return match (true) {
            $s instanceof JobApplication => $common + [
                'Position' => $s->jobPosition?->title,
                'Portfolio' => $s->portfolio_url,
                'Cover letter' => $s->cover_letter,
                'CV' => 'Open the admin panel to download the CV securely.',
            ],
            $s instanceof QuoteRequest => $common + [
                'Company' => $s->company,
                'Product' => $s->product?->name,
                'Service' => $s->service?->title,
                'Budget' => $s->budget_range,
                'Timeline' => $s->timeline,
                'Description' => $s->description,
                'Attachment' => $s->attachment_path ? 'Yes — open the admin panel to download it.' : null,
            ],
            default => $common + [
                'Company' => $s->company,
                'Subject' => $s->subject,
                'Message' => $s->message,
            ],
        };
    }
}
