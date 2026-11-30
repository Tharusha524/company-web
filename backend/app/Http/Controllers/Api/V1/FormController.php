<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Public\ContactRequest;
use App\Http\Requests\Public\JobApplicationRequest;
use App\Http\Requests\Public\QuoteRequestRequest;
use App\Jobs\SendSmsAlert;
use App\Jobs\SendSubmissionNotifications;
use App\Models\ContactEnquiry;
use App\Models\JobApplication;
use App\Models\JobPosition;
use App\Models\Product;
use App\Models\QuoteRequest;
use App\Models\Service;
use App\Models\SiteSetting;
use App\Services\Sales\LeadService;
use App\Services\Submissions\PrivateFileStore;
use App\Services\Submissions\SpamGuard;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Public forms. A submission is reported as successful only after it is safely
 * saved. Emails are sent afterwards by a queued job — a mail failure never loses it.
 */
class FormController extends Controller
{
    public function token(): JsonResponse
    {
        return response()->json(['token' => SpamGuard::issueToken()])->header('Cache-Control', 'no-store');
    }

    public function contact(ContactRequest $request): JsonResponse
    {
        $data = $request->validated();
        $spam = SpamGuard::evaluate($request, [$data['subject'] ?? null, $data['message'], $data['company'] ?? null]);

        $enquiry = $this->save(fn () => ContactEnquiry::create([
            ...collect($data)->only(['name', 'email', 'phone', 'company', 'subject', 'message'])->all(),
            ...$this->meta($request, $spam),
        ]));

        return $this->accepted($enquiry, 'Thank you. Your message has been received and our team will contact you soon.');
    }

    public function quote(QuoteRequestRequest $request): JsonResponse
    {
        $data = $request->validated();
        $spam = SpamGuard::evaluate($request, [$data['description'], $data['company'] ?? null]);

        $productId = isset($data['product']) ? Product::published()->where('slug', $data['product'])->value('id') : null;
        $serviceId = isset($data['service']) ? Service::published()->where('slug', $data['service'])->value('id') : null;

        $file = null;
        if ($request->hasFile('attachment')) {
            try {
                $file = PrivateFileStore::store($request->file('attachment'), 'quote-attachments', PrivateFileStore::ATTACHMENTS);
            } catch (RuntimeException $e) {
                return $this->fileError('attachment', $e);
            }
        }

        $quote = $this->save(fn () => QuoteRequest::create([
            ...collect($data)->only(['name', 'email', 'phone', 'company', 'description', 'budget_range', 'timeline'])->all(),
            'product_id' => $productId,
            'service_id' => $serviceId,
            'attachment_path' => $file['path'] ?? null,
            'attachment_original_name' => $file['original_name'] ?? null,
            'attachment_mime' => $file['mime'] ?? null,
            'attachment_size' => $file['size'] ?? null,
            ...$this->meta($request, $spam),
        ]), $file['path'] ?? null);

        return $this->accepted($quote, 'Thank you. We have received your request and will prepare a quote for you.');
    }

    public function apply(JobApplicationRequest $request, string $slug): JsonResponse
    {
        $position = JobPosition::published()
            ->where('slug', $slug)
            ->where(fn ($q) => $q->whereNull('closing_date')->orWhereDate('closing_date', '>=', today()))
            ->firstOrFail();

        $data = $request->validated();
        $spam = SpamGuard::evaluate($request, [$data['cover_letter'] ?? null]);

        try {
            $cv = PrivateFileStore::store($request->file('cv'), 'cvs', PrivateFileStore::DOCUMENTS);
        } catch (RuntimeException $e) {
            return $this->fileError('cv', $e);
        }

        $application = $this->save(fn () => JobApplication::create([
            ...collect($data)->only(['name', 'email', 'phone', 'portfolio_url', 'cover_letter'])->all(),
            'job_position_id' => $position->id,
            'cv_path' => $cv['path'],
            'cv_original_name' => $cv['original_name'],
            'cv_mime' => $cv['mime'],
            'cv_size' => $cv['size'],
            ...$this->meta($request, $spam),
        ]), $cv['path']);

        return $this->accepted($application, 'Thank you for applying. Our team will review your application and contact you.');
    }

    /* ---------------------------------------------------------------- */

    /**
     * @param  array{score: int, is_spam: bool}  $spam
     * @return array<string, mixed>
     */
    private function meta(Request $request, array $spam): array
    {
        return [
            'status' => $spam['is_spam'] ? 'spam' : 'new',
            'is_spam' => $spam['is_spam'],
            'spam_score' => $spam['score'],
            'consent_at' => now(),
            'privacy_policy_version' => (string) (SiteSetting::where('key', 'privacy.policy_version')->value('value') ?? '1.0'),
            'ip_address' => $request->ip(),
            'user_agent' => substr((string) $request->userAgent(), 0, 500),
            'source_url' => substr((string) $request->headers->get('referer'), 0, 500) ?: null,
        ];
    }

    /** Saves in a transaction; if saving fails, any uploaded private file is removed. */
    private function save(\Closure $create, ?string $uploadedPath = null): Model
    {
        try {
            return DB::transaction($create);
        } catch (\Throwable $e) {
            PrivateFileStore::delete($uploadedPath);
            throw $e;
        }
    }

    private function accepted(Model $submission, string $message): JsonResponse
    {
        if (! $submission->is_spam && ! $submission instanceof JobApplication) {
            LeadService::attach($submission, $submission instanceof QuoteRequest ? 'quote' : 'enquiry', $submission->product_id ?? null);
        }

        if (! $submission->is_spam) {
            try {
                SendSubmissionNotifications::dispatch($submission::class, $submission->getKey())->afterCommit();
                SendSmsAlert::forLead(match (true) {
                    $submission instanceof QuoteRequest => 'demo/quote request',
                    $submission instanceof JobApplication => 'job application',
                    default => 'message',
                }, $submission->name, $submission->phone);
            } catch (\Throwable $e) {
                // The submission is saved; a mail/queue problem must not turn into an error for the visitor.
                report($e);
            }
        }

        // Identical response for spam, so bots learn nothing.
        return response()->json(['message' => $message], 201);
    }

    private function fileError(string $field, RuntimeException $e): JsonResponse
    {
        return response()->json(['message' => $e->getMessage(), 'errors' => [$field => [$e->getMessage()]]], 422);
    }
}
