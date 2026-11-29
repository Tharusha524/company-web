<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use App\Models\Concerns\Publishable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

class Page extends Model
{
    use FlushesPublicCache, HasTranslations, Publishable, SoftDeletes;

    protected $fillable = [
        'title',
        'slug',
        'template',
        'excerpt',
        'featured_image_id',
        'is_system',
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
        'title',
        'excerpt',
        'seo_title',
        'seo_description',
    ];

    protected function casts(): array
    {
        return [
            'is_system' => 'boolean',
            'noindex' => 'boolean',
        ];
    }

    public function sections(): HasMany
    {
        return $this->hasMany(PageSection::class)->orderBy('sort_order');
    }

    public function featuredImage(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'featured_image_id');
    }

    public function ogImage(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'og_image_id');
    }
}
