<?php

namespace Tests\Feature;

use App\Models\Page;
use App\Models\Product;
use App\Models\Service;
use Database\Seeders\CompanyPagesSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class SearchAndPagesTest extends TestCase
{
    use RefreshDatabase;

    private function published(array $attrs = []): array
    {
        return $attrs + ['status' => 'published', 'published_at' => now()->subDay()];
    }

    public function test_search_finds_published_content_only(): void
    {
        Product::create($this->published(['name' => ['en' => 'Payroll System'], 'slug' => 'payroll', 'summary' => ['en' => 'Salaries and deductions']]));
        Product::create(['name' => ['en' => 'Secret Payroll Draft'], 'slug' => 'secret', 'status' => 'draft']);
        Service::create($this->published(['title' => ['en' => 'Staff Training'], 'slug' => 'training', 'summary' => ['en' => 'We train your payroll team']]));

        $res = $this->getJson('/api/v1/search?q=payroll')->assertOk();

        $res->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.products.0.url', '/products/payroll')
            ->assertJsonPath('data.services.0.url', '/services/training');
        $this->assertStringNotContainsString('Secret', $res->getContent());
    }

    public function test_search_is_case_insensitive_and_supports_sinhala(): void
    {
        Product::create($this->published(['name' => ['en' => 'Supermarket POS', 'si' => 'සුපිරි වෙළඳසැල් POS'], 'slug' => 'supermarket-pos']));

        $this->getJson('/api/v1/search?q=pos')->assertOk()->assertJsonPath('meta.total', 1);
        $this->getJson('/api/v1/search?q=SUPERMARKET')->assertOk()->assertJsonPath('meta.total', 1);
        $this->getJson('/api/v1/search?q='.urlencode('වෙළඳසැල්').'&lang=si')->assertOk()->assertJsonPath('meta.total', 1);
    }

    public function test_search_validates_and_escapes_input(): void
    {
        Product::create($this->published(['name' => ['en' => 'ERP System'], 'slug' => 'erp']));

        $this->getJson('/api/v1/search?q=a')->assertUnprocessable();
        $this->getJson('/api/v1/search?q=%25%25')->assertOk()->assertJsonPath('meta.total', 0); // "%%" must not match everything
    }

    public function test_rich_text_is_sanitized_on_output(): void
    {
        $page = Page::create($this->published(['title' => ['en' => 'Test'], 'slug' => 'test-page']));
        $page->sections()->create(['type' => 'rich_text', 'data' => [
            'html' => '<p onclick="steal()">Hi<script>alert(1)</script> <a href="javascript:alert(1)">x</a></p>',
        ]]);

        $html = $this->getJson('/api/v1/pages/test-page')->assertOk()->json('data.sections.0.data.html');

        $this->assertStringNotContainsString('script', $html);
        $this->assertStringNotContainsString('onclick', $html);
        $this->assertStringNotContainsString('javascript:', $html);
        $this->assertStringContainsString('Hi', $html);
    }

    public function test_content_with_placeholders_cannot_be_published(): void
    {
        $this->seed(CompanyPagesSeeder::class);
        $about = Page::where('slug', 'about')->firstOrFail();

        try {
            $about->update(['status' => 'published', 'published_at' => now()]);
            $this->fail('Publishing with placeholders must be blocked');
        } catch (ValidationException $e) {
            $this->assertStringContainsString('[ADD APPROVED', $e->errors()['status'][0]);
        }

        $this->assertSame('draft', $about->fresh()->status);
        $this->getJson('/api/v1/pages/about')->assertNotFound();
    }

    public function test_clean_content_can_be_published(): void
    {
        $this->seed(CompanyPagesSeeder::class);
        $faq = Page::where('slug', 'faq')->firstOrFail();

        $faq->update(['status' => 'published', 'published_at' => now()->subMinute()]);

        $this->getJson('/api/v1/pages/faq')->assertOk()->assertJsonPath('data.sections.0.type', 'faq');
    }
}
