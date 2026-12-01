<?php

namespace Tests\Feature;

use App\Models\Page;
use App\Models\Product;
use App\Models\Redirect;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** Production page serving (Google tags, 404s, redirects), sitemap, robots.txt and the setup page. */
class GoLiveTest extends TestCase
{
    use RefreshDatabase;

    private string $shell;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Mail::fake();
        $this->shell = tempnam(sys_get_temp_dir(), 'spa');
        file_put_contents($this->shell, "<!doctype html><html><head>\n<!--seo-->\n<title>DIO Solutions</title></head><body><div id=\"root\"></div></body></html>");
        config(['app.spa_shell' => $this->shell, 'app.url' => 'https://dio.lk']);
        Product::query()->update(['status' => 'published', 'published_at' => now()->subDay()]);
        Page::where('slug', 'faq')->update(['status' => 'published', 'published_at' => now()->subDay()]);
    }

    protected function tearDown(): void
    {
        @unlink($this->shell);
        parent::tearDown();
    }

    public function test_pages_are_served_with_their_own_google_tags(): void
    {
        $home = $this->get('/')->assertOk();
        $this->assertStringContainsString('<title>DIO Solutions — Digitalize Your Industry Operations</title>', $home->getContent());

        $erp = Product::where('slug', 'erp')->first();
        $erp->update(['seo_description' => 'Run finance & stock "together".']);
        $html = $this->get('/products/erp')->assertOk()->assertHeader('Cache-Control', 'no-cache, private')->getContent();
        $this->assertStringContainsString('<title>ERP System — DIO Solutions</title>', $html);
        $this->assertStringContainsString('content="Run finance &amp; stock &quot;together&quot;."', $html);
        $this->assertStringContainsString('<link rel="canonical" href="https://dio.lk/products/erp">', $html);
        $this->assertStringContainsString('<div id="root"></div>', $html);
        $this->assertEmpty($this->get('/products/erp')->headers->getCookies(), 'public pages must not set cookies');

        $this->get('/faq')->assertOk()->assertSee('<title>Frequently asked questions — DIO Solutions</title>', false);
    }

    public function test_unknown_and_unpublished_addresses_return_404_and_private_areas_are_not_indexed(): void
    {
        $this->get('/products/no-such-product')->assertNotFound()->assertSee('noindex', false);
        Product::where('slug', 'bizos')->update(['status' => 'draft']);
        $this->get('/products/bizos')->assertNotFound();
        $this->get('/about')->assertNotFound(); // still a draft until the company adds its text

        $this->get('/admin/settings')->assertOk()->assertSee('<meta name="robots" content="noindex, nofollow">', false);
        $this->get('/portal/login')->assertOk()->assertSee('noindex', false);
        $this->get('/api/v1/no-such-endpoint')->assertNotFound()->assertHeader('Content-Type', 'application/json');
    }

    public function test_old_addresses_get_a_real_301_redirect(): void
    {
        Redirect::create(['from_path' => '/old-pos', 'to_path' => '/products/supermarket-pos', 'status_code' => 301, 'is_active' => true]);
        $this->get('/old-pos')->assertStatus(301)->assertRedirect('/products/supermarket-pos');
        $this->assertSame(1, Redirect::first()->hits);
    }

    public function test_sitemap_and_robots(): void
    {
        $xml = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8')->getContent();
        $this->assertStringContainsString('<loc>https://dio.lk/products/erp</loc>', $xml);
        $this->assertStringContainsString('<loc>https://dio.lk/faq</loc>', $xml);
        $this->assertStringNotContainsString('/about<', $xml); // drafts are left out

        $this->get('/robots.txt')->assertOk()->assertSee('Disallow: /'); // not production: never indexed
        $this->app['env'] = 'production';
        $this->get('/robots.txt')->assertOk()->assertSee('Sitemap: https://dio.lk/sitemap.xml')->assertSee('Disallow: /admin');
    }

    public function test_setup_page_needs_the_secret_token(): void
    {
        $this->get('/install')->assertNotFound(); // no token configured = page does not exist
        config(['app.deploy_token' => str_repeat('a', 40)]);
        $this->get('/install?token=wrong')->assertNotFound();
        $this->get('/install?token='.str_repeat('a', 40))->assertOk()->assertSee('Health check')->assertSee('Database is up to date');

        $this->post('/install', ['token' => 'wrong', 'action' => 'update'])->assertNotFound();
        $this->post('/install', ['token' => str_repeat('a', 40), 'action' => 'admin', 'name' => 'Vishmi Sandamali', 'email' => 'Owner@DIO.lk'])
            ->assertOk()->assertSee('Super admin created');
        $owner = User::where('email', 'owner@dio.lk')->first();
        $this->assertTrue($owner->hasRole('super_admin'));

        // Only once.
        $this->post('/install', ['token' => str_repeat('a', 40), 'action' => 'admin', 'name' => 'Someone', 'email' => 'x@dio.lk'])
            ->assertOk()->assertSee('already exists');
        $this->assertNull(User::where('email', 'x@dio.lk')->first());
    }
}
