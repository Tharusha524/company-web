<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\JobPosition;
use App\Models\Media;
use App\Models\Product;
use App\Models\Project;
use App\Models\Testimonial;
use Database\Seeders\SiteSettingsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class PublicApiTest extends TestCase
{
    use RefreshDatabase;

    private function product(string $slug, array $attrs = []): Product
    {
        return Product::create($attrs + [
            'name' => ['en' => ucfirst($slug)],
            'slug' => $slug,
            'summary' => ['en' => 'Summary'],
            'status' => 'published',
            'published_at' => now()->subDay(),
        ]);
    }

    public function test_only_published_products_are_listed(): void
    {
        $this->product('live');
        $this->product('draft', ['status' => 'draft']);
        $this->product('later', ['published_at' => now()->addDay()]);

        $this->getJson('/api/v1/products')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.slug', 'live');
    }

    public function test_draft_and_scheduled_detail_pages_return_404(): void
    {
        $this->product('draft', ['status' => 'draft']);
        $this->product('later', ['published_at' => now()->addDay()]);

        $this->getJson('/api/v1/products/draft')->assertNotFound();
        $this->getJson('/api/v1/products/later')->assertNotFound();
        $this->getJson('/api/v1/products/does-not-exist')->assertNotFound();
        $this->getJson('/api/v1/products/Bad_Slug')->assertNotFound();
    }

    public function test_internal_fields_are_never_exposed(): void
    {
        $this->product('live');

        $json = $this->getJson('/api/v1/products/live')->assertOk()->json('data');

        foreach (['id', 'status', 'created_by', 'updated_by', 'deleted_at', 'sort_order', 'product_category_id'] as $field) {
            $this->assertArrayNotHasKey($field, $json, "Field {$field} must not be public");
        }
        $this->assertSame('Live', $json['seo']['title']);
    }

    public function test_detail_page_only_lists_published_related_items(): void
    {
        $product = $this->product('live');
        $published = Project::create(['title' => ['en' => 'Shown'], 'slug' => 'shown', 'status' => 'published', 'published_at' => now()->subDay()]);
        $draft = Project::create(['title' => ['en' => 'Hidden'], 'slug' => 'hidden', 'status' => 'draft']);
        $product->projects()->attach([$published->id, $draft->id]);

        $this->getJson('/api/v1/products/live')
            ->assertOk()
            ->assertJsonCount(1, 'data.projects')
            ->assertJsonPath('data.projects.0.slug', 'shown');
    }

    public function test_private_media_is_never_exposed(): void
    {
        $private = Media::create([
            'disk' => 'local', 'directory' => 'private', 'filename' => 'secret.png', 'original_name' => 'secret.png',
            'mime_type' => 'image/png', 'extension' => 'png', 'size' => 10,
        ]);
        $this->product('live', ['image_id' => $private->id]);

        $this->getJson('/api/v1/products/live')->assertOk()->assertJsonPath('data.image', null);
    }

    public function test_client_name_needs_permission(): void
    {
        $client = Client::create(['name' => 'Real Supermarket Ltd', 'display_permission' => false]);
        Project::create([
            'title' => ['en' => 'POS rollout'], 'slug' => 'pos-rollout', 'client_id' => $client->id, 'show_client_name' => true,
            'client_display_name' => ['en' => 'A supermarket chain'], 'status' => 'published', 'published_at' => now()->subDay(),
        ]);

        $this->getJson('/api/v1/projects/pos-rollout')->assertOk()->assertJsonPath('data.client', 'A supermarket chain');
        $this->getJson('/api/v1/clients')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_only_approved_consented_visible_testimonials_are_public(): void
    {
        Testimonial::create(['author_name' => 'Pending', 'quote' => ['en' => 'x'], 'approval_status' => 'pending', 'consent_obtained' => true, 'is_visible' => true]);
        Testimonial::create(['author_name' => 'Approved', 'quote' => ['en' => 'y'], 'approval_status' => 'approved', 'consent_obtained' => true, 'is_visible' => true]);

        $this->getJson('/api/v1/testimonials')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.author_name', 'Approved');
    }

    public function test_closed_jobs_are_hidden(): void
    {
        $base = ['status' => 'published', 'published_at' => now()->subWeek()];
        JobPosition::create($base + ['title' => ['en' => 'Open'], 'slug' => 'open', 'closing_date' => now()->addWeek()]);
        JobPosition::create($base + ['title' => ['en' => 'Closed'], 'slug' => 'closed', 'closing_date' => now()->subDay()]);

        $this->getJson('/api/v1/careers')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.slug', 'open');
        $this->getJson('/api/v1/careers/closed')->assertNotFound();
    }

    public function test_settings_expose_only_public_values(): void
    {
        $this->seed(SiteSettingsSeeder::class);

        $data = $this->getJson('/api/v1/settings')->assertOk()->json('data');

        $this->assertSame('DIO Solutions', $data['company.name']);
        $this->assertSame('Digitalize Your Industry Operations', $data['company.tagline']);
        $this->assertArrayNotHasKey('notifications.enquiry_recipients', $data);
        $this->assertArrayNotHasKey('privacy.retention_months_applications', $data);
    }

    public function test_language_switch_with_english_fallback(): void
    {
        $this->product('payroll', ['name' => ['en' => 'Payroll System', 'si' => 'වැටුප් පද්ධතිය']]);

        $this->getJson('/api/v1/products?lang=si')->assertOk()->assertHeader('Content-Language', 'si')
            ->assertJsonPath('data.0.name', 'වැටුප් පද්ධතිය');
        $this->getJson('/api/v1/products?lang=ta')->assertOk()->assertJsonPath('data.0.name', 'Payroll System');
        $this->getJson('/api/v1/products?lang=xx')->assertOk()->assertHeader('Content-Language', 'en');
    }

    public function test_cache_is_cleared_when_content_changes(): void
    {
        $product = $this->product('live', ['name' => ['en' => 'Old name']]);

        $this->getJson('/api/v1/products')->assertJsonPath('data.0.name', 'Old name');

        $product->update(['name' => ['en' => 'New name']]);

        $this->getJson('/api/v1/products')->assertJsonPath('data.0.name', 'New name');
    }

    public function test_cached_responses_survive_a_real_serializing_cache_store(): void
    {
        config(['cache.default' => 'file']);
        Cache::flush();
        $this->seed(SiteSettingsSeeder::class);
        $this->product('live');

        foreach (['/api/v1/settings', '/api/v1/products'] as $url) {
            $first = $this->getJson($url)->assertOk()->json();
            $second = $this->getJson($url)->assertOk()->json(); // served from cache
            $this->assertSame($first, $second, "Cached response differs for {$url}");
            $this->assertStringNotContainsString('__PHP_Incomplete_Class', json_encode($second));
        }

        Cache::flush();
    }

    public function test_public_content_sets_no_cookies_even_from_the_website(): void
    {
        $this->product('live');

        $response = $this->withHeaders(['Referer' => 'http://127.0.0.1:5173/', 'Origin' => 'http://127.0.0.1:5173'])
            ->getJson('/api/v1/products')
            ->assertOk();

        $this->assertSame([], $response->headers->getCookies(), 'Anonymous browsing must not create sessions or cookies');
    }

    public function test_insights_search_handles_special_characters_safely(): void
    {
        $this->getJson('/api/v1/insights?search='.urlencode("%' OR 1=1 --"))->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/insights?per_page=500')->assertUnprocessable();
    }
}
