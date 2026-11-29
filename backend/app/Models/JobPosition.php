<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use App\Models\Concerns\Publishable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

class JobPosition extends Model
{
    use FlushesPublicCache, HasTranslations, Publishable, SoftDeletes;

    protected $fillable = [
        'title',
        'slug',
        'department',
        'location',
        'employment_type',
        'summary',
        'description',
        'requirements',
        'closing_date',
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
        'summary',
        'description',
        'requirements',
        'seo_title',
        'seo_description',
    ];

    protected function casts(): array
    {
        return [
            'closing_date' => 'date',
            'noindex' => 'boolean',
        ];
    }

    public function applications(): HasMany
    {
        return $this->hasMany(JobApplication::class);
    }

    public function ogImage(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'og_image_id');
    }
}
