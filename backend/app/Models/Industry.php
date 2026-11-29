<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use App\Models\Concerns\Publishable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

class Industry extends Model
{
    use FlushesPublicCache, HasTranslations, Publishable, SoftDeletes;

    protected $fillable = [
        'name',
        'slug',
        'summary',
        'body',
        'challenges',
        'icon',
        'image_id',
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
        'summary',
        'body',
        'challenges',
        'seo_title',
        'seo_description',
    ];

    protected function casts(): array
    {
        return [
            'noindex' => 'boolean',
        ];
    }

    public function image(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'image_id');
    }

    public function services(): BelongsToMany
    {
        return $this->belongsToMany(Service::class);
    }

    public function products(): BelongsToMany
    {
        return $this->belongsToMany(Product::class);
    }

    public function projects(): BelongsToMany
    {
        return $this->belongsToMany(Project::class);
    }

    public function ogImage(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'og_image_id');
    }
}
