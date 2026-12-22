<?php

namespace Tests\Feature;

use App\Models\AiDocument;
use App\Models\Page;
use App\Models\Product;
use App\Models\User;
use App\Services\Ai\AiClient;
use App\Services\Ai\CompanyDocuments;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AiDocumentsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Mail::fake();
        Storage::fake('local');
        Page::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
        Product::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
        $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/admin']);
    }

    private function staff(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole($role);
        $user->forceFill(['two_factor_secret' => encrypt('JBSWY3DPEHPK3PXP'), 'two_factor_confirmed_at' => now()])->save();
        $this->actingAs($user = $user->fresh());

        return $user;
    }

    /**
     * A real (tiny) PDF: one page per entry, one text line per item.
     *
     * @param  array<int, array<int, string>>  $pages
     */
    private function pdf(array $pages, string $name = 'ERP Guide.pdf'): UploadedFile
    {
        $objects = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
        $kids = [];
        foreach ($pages as $lines) {
            $stream = "BT /F1 11 Tf 14 TL 50 800 Td\n";
            foreach ($lines as $line) {
                $stream .= '('.str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $line).") Tj T*\n";
            }
            $stream .= 'ET';
            $objects[] = '<< /Length '.strlen($stream)." >>\nstream\n{$stream}\nendstream";
            $contentId = count($objects);
            $objects[] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents {$contentId} 0 R >>";
            $kids[] = count($objects).' 0 R';
        }
        $objects[1] = '<< /Type /Pages /Kids ['.implode(' ', $kids).'] /Count '.count($kids).' >>';

        $out = "%PDF-1.4\n";
        $offsets = [];
        foreach ($objects as $i => $body) {
            $offsets[] = strlen($out);
            $out .= ($i + 1)." 0 obj\n{$body}\nendobj\n";
        }
        $xref = strlen($out);
        $out .= 'xref'."\n0 ".(count($objects) + 1)."\n0000000000 65535 f \n";
        foreach ($offsets as $o) {
            $out .= sprintf("%010d 00000 n \n", $o);
        }
        $out .= 'trailer << /Size '.(count($objects) + 1)." /Root 1 0 R >>\nstartxref\n{$xref}\n%%EOF";

        return UploadedFile::fake()->createWithContent($name, $out)->mimeType('application/pdf');
    }

    /** A fake AI that records the instructions it was given. */
    private function fakeAi(): object
    {
        $fake = new class extends AiClient
        {
            public array $calls = [];

            public function __construct() {}

            public function provider(): ?string
            {
                return 'gemini';
            }

            public function complete(string $system, array $messages, int $maxTokens = 1024, string $effort = 'low'): ?string
            {
                $this->calls[] = compact('system', 'messages');

                return 'Yes, the ERP handles several warehouses.';
            }
        };
        $this->app->instance(AiClient::class, $fake);

        return $fake;
    }

    public function test_staff_upload_a_pdf_and_the_website_assistant_uses_it(): void
    {
        $this->staff('support_manager');
        $res = $this->post('/api/v1/admin/ai/documents', ['file' => $this->pdf([
            ['DIO ERP user guide', 'The ERP system supports up to 20 warehouses in one company.'],
            ['Stock transfers between warehouses are approved by the store manager.'],
        ])])->assertCreated()
            ->assertJsonPath('data.title', 'ERP Guide')
            ->assertJsonPath('data.pages', 2)
            ->assertJsonPath('data.status', 'ready')
            ->assertJsonMissingPath('data.path');

        $doc = AiDocument::findOrFail($res->json('data.id'));
        Storage::disk('local')->assertExists($doc->path);
        $this->assertStringStartsWith('ai-documents/', $doc->path);
        $this->assertGreaterThan(0, $doc->chunks()->count());

        $ai = $this->fakeAi();
        $this->postJson('/api/v1/assistant', ['messages' => [['role' => 'user', 'content' => 'How many warehouses can the ERP handle?']]])
            ->assertOk()->assertJsonPath('data.mode', 'ai');
        $system = $ai->calls[0]['system'];
        $this->assertStringContainsString('# Company documents', $system);
        $this->assertStringContainsString('up to 20 warehouses', $system);
        $this->assertStringContainsString('never offer to send, share or link', $system);

        // Switched off: the AI no longer sees it.
        $this->actingAs(User::role('support_manager')->first());
        $this->patchJson("/api/v1/admin/ai/documents/{$doc->id}", ['is_active' => false])->assertOk()->assertJsonPath('data.is_active', false);
        $this->postJson('/api/v1/assistant', ['messages' => [['role' => 'user', 'content' => 'How many warehouses?']]])->assertOk();
        $this->assertStringNotContainsString('up to 20 warehouses', $ai->calls[1]['system']);

        // Deleted: the file and its text are gone.
        $this->deleteJson("/api/v1/admin/ai/documents/{$doc->id}")->assertNoContent();
        Storage::disk('local')->assertMissing($doc->path);
        $this->assertDatabaseCount('ai_document_chunks', 0);
    }

    public function test_large_documents_send_only_the_matching_parts(): void
    {
        $filler = [];
        for ($p = 0; $p < 40; $p++) {
            $filler[] = array_fill(0, 12, "Page {$p} explains invoices, receipts, cashier shifts and daily sales reports for retail shops in detail.");
        }
        $filler[25][3] = 'Gym members check in with a QR code at the front desk turnstile.';
        $doc = app(CompanyDocuments::class)->store($this->pdf($filler, 'Big manual.pdf'), 'Big manual', null);
        $this->assertGreaterThan(30000, $doc->characters);

        $prompt = app(CompanyDocuments::class)->promptFor('How do gym members check in? turnstile');
        $this->assertStringContainsString('QR code at the front desk turnstile', $prompt);
        $this->assertStringContainsString('(page 26)', $prompt);
        $this->assertLessThan(12000, mb_strlen($prompt));

        $this->assertSame('', app(CompanyDocuments::class)->promptFor('zzz qqq'));
    }

    public function test_only_allowed_staff_can_manage_documents_and_bad_files_are_refused(): void
    {
        $this->staff('hr_manager');
        $this->getJson('/api/v1/admin/ai/documents')->assertForbidden();
        $this->post('/api/v1/admin/ai/documents', ['file' => $this->pdf([['Hello']])], ['Accept' => 'application/json'])->assertForbidden();

        $this->staff('content_manager');
        $this->getJson('/api/v1/admin/ai/documents')->assertOk();
        $this->post('/api/v1/admin/ai/documents', ['file' => UploadedFile::fake()->create('notes.docx', 10)], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->post('/api/v1/admin/ai/documents', ['file' => UploadedFile::fake()->createWithContent('broken.pdf', '%PDF-1.4 not really')->mimeType('application/pdf')], ['Accept' => 'application/json'])
            ->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->assertDatabaseCount('ai_documents', 0);
    }

    public function test_the_whatsapp_bot_also_reads_the_documents(): void
    {
        app(CompanyDocuments::class)->store($this->pdf([['Payroll calculates EPF and ETF automatically every month.']]), 'Payroll facts', null);
        $ai = $this->fakeAi();
        $method = new \ReflectionMethod(\App\Services\WhatsApp\WhatsAppBot::class, 'instructions');
        $text = $method->invoke(app(\App\Services\WhatsApp\WhatsAppBot::class), 'Does payroll do EPF?');
        $this->assertStringContainsString('EPF and ETF automatically', $text);
        $this->assertEmpty($ai->calls);
    }
}
