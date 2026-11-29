<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Spatie\Translatable\HasTranslations;

class ProjectImage extends Model
{
    use FlushesPublicCache, HasTranslations;

    protected $fillable = [
        'project_id',
        'media_id',
        'caption',
        'sort_order',
    ];

    /** @var array<int, string> */
    public array $translatable = [
        'caption',
    ];

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function media(): BelongsTo
    {
        return $this->belongsTo(Media::class);
    }
}
