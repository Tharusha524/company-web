<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Spatie\Translatable\HasTranslations;

class ProductImage extends Model
{
    use FlushesPublicCache, HasTranslations;

    protected $fillable = [
        'product_id',
        'media_id',
        'caption',
        'sort_order',
    ];

    /** @var array<int, string> */
    public array $translatable = [
        'caption',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function media(): BelongsTo
    {
        return $this->belongsTo(Media::class);
    }
}
