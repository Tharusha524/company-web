<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Client extends Model
{
    use FlushesPublicCache, SoftDeletes;

    protected $fillable = [
        'name',
        'logo_id',
        'website_url',
        'display_permission',
        'is_visible',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'display_permission' => 'boolean',
            'is_visible' => 'boolean',
        ];
    }

    /** Only clients with written permission to be shown publicly. */
    public function scopePubliclyVisible(Builder $query): Builder
    {
        return $query->where('display_permission', true)->where('is_visible', true);
    }

    public function logo(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'logo_id');
    }

    public function projects(): HasMany
    {
        return $this->hasMany(Project::class);
    }

    public function testimonials(): HasMany
    {
        return $this->hasMany(Testimonial::class)->orderBy('sort_order');
    }
}
