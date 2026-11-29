<?php

namespace Tests\Feature;

use App\Mail\SubmissionConfirmation;
use App\Mail\SubmissionReceived;
use App\Models\ContactEnquiry;
use App\Models\JobApplication;
use App\Models\JobPosition;
use App\Models\QuoteRequest;
use App\Services\Submissions\SpamGuard;
use Database\Seeders\SiteSettingsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PublicFormsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(SiteSettingsSeeder::class);
        Mail::fake();
        Storage::fake('local');
        Storage::fake('public');
    }

    /** A token issued 10 seconds ago, like a real visitor filling the form. */
    private function token(): string
    {
        $this->travel(-10)->seconds();
        $token = SpamGuard::issueToken();
        $this->travelBack();

        return $token;
    }

    private function contact(array $overrides = []): array
    {
        return $overrides + [
            'name' => 'Nimal Perera',
            'email' => 'nimal@example.lk',
            'phone' => '+94 77 123 4567',
            'message' => 'We need a POS system for our supermarket.',
            'consent' => true,
            'form_token' => $this->token(),
            'website' => '',
        ];
    }

    private function pdf(string $name = 'cv.pdf'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
    }

    private function openJob(): JobPosition
    {
        return JobPosition::create(['title' => ['en' => 'Laravel Developer'], 'slug' => 'laravel-developer', 'status' => 'published', 'published_at' => now()->subDay()]);
    }

    public function test_form_token_endpoint_is_not_cached(): void
    {
        $this->getJson('/api/v1/forms/token')->assertOk()->assertJsonStructure(['token'])
            ->assertHeader('Cache-Control', 'no-store, private');
    }

    public function test_valid_contact_enquiry_is_saved_and_emails_are_sent(): void
    {
        $this->postJson('/api/v1/contact', $this->contact())->assertCreated();

        $enquiry = ContactEnquiry::sole();
        $this->assertSame('new', $enquiry->status);
        $this->assertFalse($enquiry->is_spam);
        $this->assertNotNull($enquiry->consent_at);
        $this->assertSame('1.0', $enquiry->privacy_policy_version);
        $this->assertNotNull($enquiry->fresh()->notified_at);

        Mail::assertSent(SubmissionReceived::class, fn ($m) => $m->hasTo('diosolutionssl@gmail.com'));
        Mail::assertSent(SubmissionConfirmation::class, fn ($m) => $m->hasTo('nimal@example.lk'));
    }

    public function test_honeypot_submission_is_flagged_silently_and_nobody_is_emailed(): void
    {
        $this->postJson('/api/v1/contact', $this->contact(['website' => 'http://spam.example']))->assertCreated();

        $this->assertTrue(ContactEnquiry::sole()->is_spam);
        Mail::assertNothingSent();
    }

    public function test_too_fast_submission_is_flagged_as_spam(): void
    {
        $this->postJson('/api/v1/contact', $this->contact(['form_token' => SpamGuard::issueToken()]))->assertCreated();

        $this->assertTrue(ContactEnquiry::sole()->is_spam);
    }

    public function test_link_stuffed_message_is_flagged(): void
    {
        $this->postJson('/api/v1/contact', $this->contact([
            'message' => 'Buy now http://a.example http://b.example http://c.example http://d.example casino',
        ]))->assertCreated();

        $this->assertTrue(ContactEnquiry::sole()->is_spam);
    }

    public function test_invalid_token_and_missing_consent_are_rejected(): void
    {
        $this->postJson('/api/v1/contact', $this->contact(['form_token' => 'forged']))->assertUnprocessable()->assertJsonValidationErrors('form_token');
        $this->postJson('/api/v1/contact', $this->contact(['consent' => false]))->assertUnprocessable()->assertJsonValidationErrors('consent');
        $this->assertSame(0, ContactEnquiry::count());
    }

    public function test_html_in_name_is_stripped(): void
    {
        $this->postJson('/api/v1/contact', $this->contact(['name' => '<script>alert(1)</script>Kamal']))->assertCreated();

        $this->assertSame('alert(1)Kamal', ContactEnquiry::sole()->name);
    }

    public function test_same_email_is_rate_limited(): void
    {
        for ($i = 0; $i < 3; $i++) {
            $this->postJson('/api/v1/contact', $this->contact())->assertCreated();
        }
        $this->postJson('/api/v1/contact', $this->contact())->assertStatus(429);
    }

    public function test_mail_failure_does_not_lose_the_submission(): void
    {
        Mail::shouldReceive('to')->andThrow(new \RuntimeException('SMTP down'));

        $this->postJson('/api/v1/contact', $this->contact())->assertCreated();

        $this->assertSame(1, ContactEnquiry::count());
        $this->assertNull(ContactEnquiry::sole()->notified_at);
    }

    public function test_job_application_stores_cv_privately(): void
    {
        $this->openJob();

        $this->post('/api/v1/careers/laravel-developer/apply', $this->contact([
            'cv' => $this->pdf(),
            'portfolio_url' => 'https://github.com/example',
        ]), ['Accept' => 'application/json'])->assertCreated();

        $application = JobApplication::sole();
        Storage::disk('local')->assertExists($application->cv_path);
        $this->assertStringStartsWith('cvs/', $application->cv_path);
        $this->assertStringNotContainsString('cv.pdf', $application->cv_path, 'Original file names must not be used as paths');
        $this->assertSame([], Storage::disk('public')->allFiles(), 'CVs must never be on the public disk');
    }

    public function test_disguised_executable_cv_is_rejected(): void
    {
        $this->openJob();
        $fake = UploadedFile::fake()->createWithContent('cv.pdf', "MZ\x90\x00 this is really a Windows program");

        $this->post('/api/v1/careers/laravel-developer/apply', $this->contact(['cv' => $fake]), ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('cv');

        $this->assertSame(0, JobApplication::count());
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    public function test_fake_docx_archive_is_rejected(): void
    {
        $zipPath = tempnam(sys_get_temp_dir(), 'zip');
        $zip = new \ZipArchive;
        $zip->open($zipPath, \ZipArchive::OVERWRITE);
        $zip->addFromString('payload.php', '<?php echo 1;');
        $zip->close();

        $this->post('/api/v1/quote-requests', $this->contact([
            'description' => 'We need an ERP system for three branches.',
            'attachment' => new UploadedFile($zipPath, 'brief.docx', null, null, true),
        ]), ['Accept' => 'application/json'])->assertUnprocessable()->assertJsonValidationErrors('attachment');

        $this->assertSame(0, QuoteRequest::count());
    }

    public function test_cannot_apply_to_closed_or_draft_jobs(): void
    {
        JobPosition::create(['title' => ['en' => 'Old'], 'slug' => 'old-role', 'status' => 'published', 'published_at' => now()->subMonth(), 'closing_date' => now()->subDay()]);
        JobPosition::create(['title' => ['en' => 'Draft'], 'slug' => 'draft-role', 'status' => 'draft']);

        foreach (['old-role', 'draft-role'] as $slug) {
            $this->post("/api/v1/careers/{$slug}/apply", $this->contact(['cv' => $this->pdf()]), ['Accept' => 'application/json'])->assertNotFound();
        }
        $this->assertSame(0, JobApplication::count());
    }

    public function test_quote_request_links_only_published_products(): void
    {
        $this->postJson('/api/v1/quote-requests', $this->contact([
            'description' => 'Please quote a supermarket POS for two counters.',
            'product' => 'supermarket-pos', // exists only as draft / not at all here
            'budget_range' => 'not_sure',
        ]))->assertCreated();

        $this->assertNull(QuoteRequest::sole()->product_id);
    }

    public function test_retention_command_deletes_expired_data_and_files(): void
    {
        $this->openJob();
        $this->post('/api/v1/careers/laravel-developer/apply', $this->contact(['cv' => $this->pdf()]), ['Accept' => 'application/json'])->assertCreated();
        $application = JobApplication::sole();
        $recent = ContactEnquiry::create(['name' => 'Recent', 'email' => 'r@example.lk', 'message' => 'Hello there team']);

        $this->travel(13)->months();
        $this->artisan('app:prune-submissions')->assertSuccessful();

        $this->assertModelMissing($application);
        Storage::disk('local')->assertMissing($application->cv_path);
        $this->assertModelExists($recent); // enquiries are kept 24 months
    }
}
