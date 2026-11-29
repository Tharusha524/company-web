<?php

namespace Tests\Feature;

use App\Models\ContactEnquiry;
use App\Models\JobApplication;
use App\Models\JobPosition;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminInboxTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
        Storage::fake('local');
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
    }

    private function actingAsRole(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);
        $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        $this->actingAs($user = $user->fresh());

        return $user;
    }

    private function application(): JobApplication
    {
        Storage::disk('local')->put('cvs/2026/11/abc.pdf', '%PDF-1.4 test');
        $job = JobPosition::create(['title' => ['en' => 'Developer'], 'slug' => 'developer']);

        return JobApplication::create([
            'job_position_id' => $job->id, 'name' => 'Applicant', 'email' => 'a@example.lk', 'phone' => '0771234567',
            'cv_path' => 'cvs/2026/11/abc.pdf', 'cv_original_name' => 'My CV (final).pdf', 'cv_mime' => 'application/pdf', 'cv_size' => 13,
        ]);
    }

    public function test_marketing_can_work_the_enquiry_inbox(): void
    {
        $user = $this->actingAsRole('marketing_manager');
        $enquiry = ContactEnquiry::create(['name' => 'Kamal', 'email' => 'k@example.lk', 'message' => 'Need a POS system']);
        ContactEnquiry::create(['name' => 'Bot', 'email' => 'b@spam.test', 'message' => 'casino', 'is_spam' => true, 'status' => 'spam']);

        $this->getJson('/api/v1/admin/inbox/enquiries')->assertOk()->assertJsonCount(1, 'data'); // spam hidden by default
        $this->getJson("/api/v1/admin/inbox/enquiries/{$enquiry->id}")->assertOk()->assertJsonPath('data.subject', null)->assertJsonPath('data.message', 'Need a POS system');
        $this->getJson('/api/v1/admin/inbox/enquiries?status=spam')->assertOk()->assertJsonCount(1, 'data');

        $this->patchJson("/api/v1/admin/inbox/enquiries/{$enquiry->id}", ['status' => 'in_progress', 'assigned_to' => $user->id])
            ->assertOk()->assertJsonPath('data.status', 'in_progress');
        $this->postJson("/api/v1/admin/inbox/enquiries/{$enquiry->id}/notes", ['body' => '<b>Called</b> the customer'])
            ->assertOk()->assertJsonPath('data.notes.0.body', 'Called the customer');
    }

    public function test_only_hr_can_see_applications_and_cv_downloads_are_logged(): void
    {
        $application = $this->application();

        $this->actingAsRole('marketing_manager');
        $this->getJson('/api/v1/admin/inbox/applications')->assertForbidden();
        $this->get("/api/v1/admin/inbox/applications/{$application->id}/file")->assertForbidden();

        $this->actingAsRole('hr_manager');
        $this->getJson("/api/v1/admin/inbox/applications/{$application->id}")->assertOk()->assertJsonPath('data.position', 'Developer');
        $response = $this->get("/api/v1/admin/inbox/applications/{$application->id}/file")->assertOk();

        $this->assertStringContainsString('my-cv-final.pdf', $response->headers->get('content-disposition'));
        $this->assertStringContainsString('no-store', $response->headers->get('cache-control'));
        $this->assertDatabaseHas('activity_logs', ['action' => 'application_viewed']);
        $this->assertDatabaseHas('activity_logs', ['action' => 'file_downloaded']);
    }

    public function test_export_needs_permission_and_neutralises_spreadsheet_formulas(): void
    {
        ContactEnquiry::create(['name' => '=HYPERLINK("http://evil")', 'email' => 'x@example.lk', 'message' => 'Hello team']);

        $this->actingAsRole('marketing_manager'); // has view, not export
        $this->get('/api/v1/admin/inbox/enquiries/export')->assertForbidden();

        $this->actingAsRole('administrator');
        $csv = $this->get('/api/v1/admin/inbox/enquiries/export')->assertOk()->streamedContent();
        $this->assertStringContainsString("'=HYPERLINK", $csv);
        $this->assertStringNotContainsString(',=HYPERLINK', $csv);
    }

    public function test_privacy_deletion_removes_record_and_file(): void
    {
        $application = $this->application();

        $this->actingAsRole('hr_manager'); // no privacy.manage
        $this->deleteJson("/api/v1/admin/inbox/applications/{$application->id}")->assertForbidden();

        $this->actingAsRole('administrator');
        $this->deleteJson("/api/v1/admin/inbox/applications/{$application->id}")->assertNoContent();
        $this->assertModelMissing($application);
        Storage::disk('local')->assertMissing('cvs/2026/11/abc.pdf');
    }

    public function test_dashboard_shows_only_permitted_blocks(): void
    {
        ContactEnquiry::create(['name' => 'Kamal', 'email' => 'k@example.lk', 'message' => 'Need a POS']);

        $this->actingAsRole('hr_manager');
        $data = $this->getJson('/api/v1/admin/dashboard')->assertOk()->json('data');
        $this->assertArrayNotHasKey('enquiries', $data['inbox']);
        $this->assertArrayHasKey('applications', $data['inbox']);
        $this->assertArrayNotHasKey('products', $data['content']);

        $this->actingAsRole('super_admin');
        $data = $this->getJson('/api/v1/admin/dashboard?days=7')->assertOk()->json('data');
        $this->assertSame(1, $data['inbox']['enquiries']);
        $this->assertCount(7, $data['chart']);
    }
}
