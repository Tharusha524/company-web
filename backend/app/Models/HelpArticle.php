<?php

namespace App\Models;

use App\Models\Concerns\FlushesPublicCache;
use App\Models\Concerns\Publishable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use Spatie\Translatable\HasTranslations;

/** Help centre: how-to guides and videos for each product. */
class HelpArticle extends Model
{
    use FlushesPublicCache, HasTranslations, Publishable, SoftDeletes;

    protected $fillable = [
        'product_id', 'title', 'slug', 'summary', 'body', 'video_url', 'is_featured',
        'status', 'published_at', 'sort_order', 'seo_title', 'seo_description', 'og_image_id', 'canonical_url', 'noindex',
    ];

    /** @var array<int, string> */
    public array $translatable = ['title', 'summary', 'body', 'seo_title', 'seo_description'];

    protected function casts(): array
    {
        return ['is_featured' => 'boolean', 'noindex' => 'boolean'];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
