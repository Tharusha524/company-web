<?php

namespace App\Support\Database;

use Illuminate\Database\Schema\Blueprint;

/**
 * Shared columns for every publishable CMS entity (pages, services, products, …).
 *
 * Translatable text is stored as JSON ({"en": "...", "si": "...", "ta": "..."})
 * so Sinhala and Tamil can be added later without schema changes.
 */
final class ContentColumns
{
    public static function publication(Blueprint $table): void
    {
        // draft | published | archived
        $table->string('status', 20)->default('draft');
        // Scheduled publishing = status "published" with a future published_at.
        $table->timestamp('published_at')->nullable();
        $table->unsignedInteger('sort_order')->default(0);
        $table->index(['status', 'published_at']);
        $table->index('sort_order');
    }

    public static function seo(Blueprint $table): void
    {
        $table->json('seo_title')->nullable();
        $table->json('seo_description')->nullable();
        $table->foreignId('og_image_id')->nullable()->constrained('media')->nullOnDelete();
        $table->string('canonical_url', 500)->nullable();
        $table->boolean('noindex')->default(false);
    }

    public static function authorship(Blueprint $table): void
    {
        $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
        $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
        $table->timestamps();
        $table->softDeletes();
    }

    /** All of the above. */
    public static function all(Blueprint $table): void
    {
        self::publication($table);
        self::seo($table);
        self::authorship($table);
    }
}
