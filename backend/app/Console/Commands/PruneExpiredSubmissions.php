<?php

namespace App\Console\Commands;

use App\Models\Booking;
use App\Models\BrochureRequest;
use App\Models\ContactEnquiry;
use App\Models\FormSubmission;
use App\Models\JobApplication;
use App\Models\Lead;
use App\Models\WhatsAppConversation;
use App\Models\NewsletterSubscriber;
use App\Models\Quotation;
use App\Models\QuoteRequest;
use App\Models\Referral;
use App\Models\SiteSetting;
use App\Models\WebinarRegistration;
use App\Services\Submissions\PrivateFileStore;
use App\Support\ActivityLogger;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;

/**
 * Privacy retention: deletes personal data older than the periods set in
 * Settings (defaults: enquiries 24 months, job applications 12 months, spam 30 days),
 * including the private files. Scheduled daily.
 */
class PruneExpiredSubmissions extends Command
{
    protected $signature = 'app:prune-submissions';

    protected $description = 'Delete submissions and files older than the retention periods';

    public function handle(): int
    {
        $enquiryMonths = (int) (SiteSetting::where('key', 'privacy.retention_months_enquiries')->value('value') ?: 24);
        $applicationMonths = (int) (SiteSetting::where('key', 'privacy.retention_months_applications')->value('value') ?: 12);

        $counts = [
            'contact_enquiries' => $this->prune(ContactEnquiry::query(), $enquiryMonths),
            'quote_requests' => $this->prune(QuoteRequest::query(), $enquiryMonths, 'attachment_path'),
            'job_applications' => $this->prune(JobApplication::query(), $applicationMonths, 'cv_path'),
            'brochure_requests' => BrochureRequest::where('created_at', '<', now()->subMonths($enquiryMonths))
                ->orWhere(fn (Builder $q) => $q->where('is_spam', true)->where('created_at', '<', now()->subDays(30)))->delete(),
            'bookings' => Booking::where('starts_at', '<', now()->subMonths($enquiryMonths))->delete(),
            // Accepted quotations are business records and stay.
            'quotations' => Quotation::where('status', '!=', 'accepted')->where('created_at', '<', now()->subMonths($enquiryMonths))->delete(),
            'referrals' => Referral::where('created_at', '<', now()->subMonths($enquiryMonths))
                ->orWhere(fn (Builder $q) => $q->where('is_spam', true)->where('created_at', '<', now()->subDays(30)))->delete(),
            'webinar_registrations' => WebinarRegistration::where('created_at', '<', now()->subMonths($enquiryMonths))->delete(),
            // Newsletter sign-ups that were never confirmed.
            'newsletter_subscribers' => NewsletterSubscriber::where('status', 'pending')->where('updated_at', '<', now()->subDays(30))->delete(),
            // WhatsApp chats with no message for the whole period (messages go with them).
            'whatsapp_conversations' => WhatsAppConversation::where('last_message_at', '<', now()->subMonths($enquiryMonths))->delete(),
            'form_submissions' => FormSubmission::where('created_at', '<', now()->subMonths($enquiryMonths))
                ->orWhere(fn (Builder $q) => $q->where('is_spam', true)->where('created_at', '<', now()->subDays(30)))->delete(),
        ];
        // A lead with no activity for the whole retention period is removed with its notes.
        $staleLeads = Lead::where(fn (Builder $q) => $q->where('last_activity_at', '<', now()->subMonths($enquiryMonths))
            ->orWhere(fn (Builder $w) => $w->whereNull('last_activity_at')->where('updated_at', '<', now()->subMonths($enquiryMonths))))
            ->where('updated_at', '<', now()->subMonths($enquiryMonths));
        $counts['leads'] = 0;
        $staleLeads->chunkById(200, function ($leads) use (&$counts) {
            foreach ($leads as $lead) {
                $lead->notes()->delete();
                $lead->delete();
                $counts['leads']++;
            }
        });

        $total = array_sum($counts);
        if ($total > 0) {
            ActivityLogger::log('retention_prune', null, "Deleted {$total} expired submissions", $counts);
        }
        $this->info("Deleted {$total} expired submissions.");

        return self::SUCCESS;
    }

    private function prune(Builder $query, int $months, ?string $fileColumn = null): int
    {
        $count = 0;

        $query->where(fn (Builder $q) => $q
            ->where('created_at', '<', now()->subMonths($months))
            ->orWhere(fn (Builder $s) => $s->where('is_spam', true)->where('created_at', '<', now()->subDays(30))))
            ->chunkById(200, function ($rows) use (&$count, $fileColumn) {
                foreach ($rows as $row) {
                    if ($fileColumn) {
                        PrivateFileStore::delete($row->{$fileColumn});
                    }
                    $row->notes()->delete();
                    $row->delete();
                    $count++;
                }
            });

        return $count;
    }
}
