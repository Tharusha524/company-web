<?php

namespace Database\Seeders;

use App\Models\Industry;
use App\Models\Page;
use App\Models\Product;
use App\Models\Service;
use App\Models\TeamMember;
use App\Support\ContentCache;
use Illuminate\Database\Seeder;
use RuntimeException;

/**
 * LOCAL DEVELOPMENT ONLY: publishes the draft content so the website can be
 * previewed before the admin panel exists. Refuses to run in production.
 * (Uses direct queries, so pages with placeholders are visible locally to show
 * what still needs real content. In production the placeholder guard blocks them.)
 *
 *   php artisan db:seed --class=DevelopmentPreviewSeeder
 */
class DevelopmentPreviewSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            throw new RuntimeException('DevelopmentPreviewSeeder may only run in a local environment.');
        }

        $this->call(DatabaseSeeder::class);

        $publish = ['status' => 'published', 'published_at' => now()->subMinute()];

        foreach ([Product::class, Service::class, Industry::class] as $model) {
            $model::query()->where('status', 'draft')->update($publish);
        }
        Page::query()->whereIn('slug', ['home', 'about', 'faq', 'privacy-policy', 'terms', 'cookie-policy'])->update($publish);
        TeamMember::query()->update(['is_visible' => true]);

        // Query-builder updates skip model events, so clear the public cache explicitly.
        ContentCache::flush();
    }
}
