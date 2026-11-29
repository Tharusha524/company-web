<?php

namespace App\Jobs;

use App\Mail\SubmissionConfirmation;
use App\Mail\SubmissionReceived;
use App\Models\ContactEnquiry;
use App\Models\JobApplication;
use App\Models\QuoteRequest;
use App\Models\SiteSetting;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Mail;

/**
 * Emails staff about a new submission and sends the visitor a confirmation.
 * Runs on the queue with retries; the submission itself is already saved.
 */
class SendSubmissionNotifications implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [60, 300];

    /** @param class-string<ContactEnquiry|QuoteRequest|JobApplication> $type */
    public function __construct(public string $type, public int $id) {}

    public function handle(): void
    {
        $submission = $this->type::find($this->id);
        if (! $submission || $submission->is_spam || $submission->notified_at) {
            return;
        }

        match (true) {
            $submission instanceof JobApplication => $submission->loadMissing('jobPosition'),
            $submission instanceof QuoteRequest => $submission->loadMissing(['product', 'service']),
            default => null,
        };

        $settingKey = $submission instanceof JobApplication
            ? 'notifications.application_recipients'
            : 'notifications.enquiry_recipients';

        $recipients = array_filter((array) SiteSetting::where('key', $settingKey)->value('value'));

        if ($recipients !== []) {
            Mail::to($recipients)->send(new SubmissionReceived($submission));
        }
        Mail::to($submission->email)->send(new SubmissionConfirmation($submission));

        $submission->forceFill(['notified_at' => now()])->save();
    }
}
