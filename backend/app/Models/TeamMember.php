<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

class TeamMember extends Model
{
    use FlushesPublicCache, HasTranslations, SoftDeletes;

    protected $fillable = [
        'name',
        'role',
        'bio',
        'photo_id',
        'social_links',
        'is_leadership',
        'is_visible',
        'sort_order',
    ];

    /** @var array<int, string> */
    public array $translatable = [
        'role',
        'bio',
    ];

    protected function casts(): array
    {
        return [
            'social_links' => 'array',
            'is_leadership' => 'boolean',
            'is_visible' => 'boolean',
        ];
    }

    public function photo(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'photo_id');
    }
}
