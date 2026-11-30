<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Spatie\Translatable\HasTranslations;

/** A pricing package for one product (Admin → Pricing plans). */
class Plan extends Model
{
    use FlushesPublicCache, HasTranslations;

    protected $fillable = [
        'product_id', 'name', 'price_label', 'period', 'description', 'features',
        'is_highlighted', 'is_visible', 'sort_order',
    ];

    /** @var array<int, string> */
    public array $translatable = ['name', 'price_label', 'description', 'features'];

    protected function casts(): array
    {
        return ['is_highlighted' => 'boolean', 'is_visible' => 'boolean'];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
