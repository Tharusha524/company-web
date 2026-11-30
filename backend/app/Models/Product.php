<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use App\Models\Concerns\Publishable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

class Product extends Model
{
    use FlushesPublicCache, HasTranslations, Publishable, SoftDeletes;

    protected $fillable = [
        'product_category_id',
        'name',
        'slug',
        'tagline',
        'summary',
        'body',
        'benefits',
        'features',
        'faqs',
        'icon',
        'logo_id',
        'image_id',
        'brochure_id',
        'demo_url',
        'video_url',
        'docs_url',
        'is_featured',
        'status',
        'published_at',
        'sort_order',
        'seo_title',
        'seo_description',
        'og_image_id',
        'canonical_url',
        'noindex',
    ];

    /** @var array<int, string> */
    public array $translatable = [
        'name',
        'tagline',
        'summary',
        'body',
        'benefits',
        'features',
        'faqs',
        'seo_title',
        'seo_description',
    ];

    protected function casts(): array
    {
        return [
            'is_featured' => 'boolean',
            'noindex' => 'boolean',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(ProductCategory::class, 'product_category_id');
    }

    public function logo(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'logo_id');
    }

    public function image(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'image_id');
    }

    public function brochure(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'brochure_id');
    }

    public function helpArticles(): HasMany
    {
        return $this->hasMany(HelpArticle::class);
    }

    public function plans(): HasMany
    {
        return $this->hasMany(Plan::class)->where('is_visible', true)->orderBy('sort_order')->orderBy('id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order');
    }

    public function services(): BelongsToMany
    {
        return $this->belongsToMany(Service::class);
    }

    public function projects(): BelongsToMany
    {
        return $this->belongsToMany(Project::class);
    }

    public function industries(): BelongsToMany
    {
        return $this->belongsToMany(Industry::class);
    }

    public function ogImage(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'og_image_id');
    }
}
