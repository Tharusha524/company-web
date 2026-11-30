<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PageSection extends Model
{
    use FlushesPublicCache;

    protected $fillable = [
        'page_id',
        'type',
        'data',
        'translations',
        'sort_order',
        'is_visible',
    ];

    protected function casts(): array
    {
        return [
            'data' => 'array',
            'translations' => 'array',
            'is_visible' => 'boolean',
        ];
    }

    public function page(): BelongsTo
    {
        return $this->belongsTo(Page::class);
    }
}
