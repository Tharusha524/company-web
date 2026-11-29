<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\Service;
use App\Models\Testimonial;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ContentRulesTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_published_items_with_past_publish_date_are_public(): void
    {
        $draft = Product::create(['name' => ['en' => 'Draft'], 'slug' => 'draft', 'status' => 'draft']);
        $scheduled = Product::create(['name' => ['en' => 'Later'], 'slug' => 'later', 'status' => 'published', 'published_at' => now()->addDay()]);
        $live = Product::create(['name' => ['en' => 'Live'], 'slug' => 'live', 'status' => 'published', 'published_at' => now()->subMinute()]);
        $archived = Product::create(['name' => ['en' => 'Old'], 'slug' => 'old', 'status' => 'archived', 'published_at' => now()->subYear()]);

        $publicIds = Product::published()->pluck('id')->all();

        $this->assertSame([$live->id], $publicIds);
        $this->assertFalse($draft->isPublished());
        $this->assertFalse($scheduled->isPublished());
        $this->assertFalse($archived->isPublished());
    }

    public function test_scheduled_item_becomes_public_when_its_time_arrives(): void
    {
        Product::create(['name' => ['en' => 'Soon'], 'slug' => 'soon', 'status' => 'published', 'published_at' => now()->addHour()]);

        $this->assertSame(0, Product::published()->count());
        $this->travel(2)->hours();
        $this->assertSame(1, Product::published()->count());
    }

    public function test_testimonials_need_approval_consent_and_visibility(): void
    {
        $base = ['author_name' => 'A', 'quote' => ['en' => 'Great']];

        Testimonial::create($base + ['approval_status' => 'pending', 'consent_obtained' => true, 'is_visible' => true]);
        Testimonial::create($base + ['approval_status' => 'approved', 'consent_obtained' => false, 'is_visible' => true]);
        Testimonial::create($base + ['approval_status' => 'approved', 'consent_obtained' => true, 'is_visible' => false]);
        $ok = Testimonial::create($base + ['approval_status' => 'approved', 'consent_obtained' => true, 'is_visible' => true]);

        $this->assertSame([$ok->id], Testimonial::publiclyVisible()->pluck('id')->all());
    }

    public function test_translatable_fields_store_per_language(): void
    {
        $product = Product::create(['name' => ['en' => 'Payroll System', 'si' => 'වැටුප් පද්ධතිය'], 'slug' => 'payroll-t']);

        $this->assertSame('Payroll System', $product->getTranslation('name', 'en'));
        $this->assertSame('වැටුප් පද්ධතිය', $product->getTranslation('name', 'si'));
        // Missing Tamil falls back to English
        $this->assertSame('Payroll System', $product->getTranslation('name', 'ta'));
    }

    public function test_seeders_are_production_safe(): void
    {
        $this->seed(DatabaseSeeder::class);

        $this->assertSame(0, User::count(), 'Seeders must never create user accounts');
        $this->assertSame(6, Product::count());
        $this->assertSame(0, Product::published()->count(), 'Seeded products must stay drafts until approved');
        $this->assertSame(4, Service::count());
        $this->assertSame(0, Service::published()->count(), 'Seeded services must stay drafts until approved');

        // Running twice must not duplicate anything
        $this->seed(DatabaseSeeder::class);
        $this->assertSame(6, Product::count());
        $this->assertSame(4, Service::count());
    }
}
