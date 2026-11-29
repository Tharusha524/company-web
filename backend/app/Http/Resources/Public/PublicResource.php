<?php

namespace App\Http\Resources\Public;

use App\Models\Media;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Base class for public API output. Each subclass lists its public fields
 * explicitly — internal fields (status, authorship, notes, private paths)
 * are never serialized by accident.
 *
 * @property Model $resource
 */
abstract class PublicResource extends JsonResource
{
    protected bool $detail = false;

    public static $wrap = 'data';

    /** Full detail-page output instead of the compact list output. */
    public function detail(): static
    {
        $this->detail = true;

        return $this;
    }

    /** @return array<string, mixed> */
    protected function seo(string $fallbackTitle, ?string $fallbackDescription = null): array
    {
        $m = $this->resource;

        return [
            'title' => $m->seo_title ?: $fallbackTitle,
            'description' => $m->seo_description ?: $fallbackDescription,
            'canonical_url' => $m->canonical_url,
            'noindex' => (bool) $m->noindex,
            'og_image' => $this->media($m, 'ogImage'),
        ];
    }

    /** A public image for a loaded relation, or null (missing, not loaded, or private). */
    protected function media(Model $model, string $relation): ?array
    {
        if (! $model->relationLoaded($relation) || ! $model->{$relation} instanceof Media) {
            return null;
        }

        return MediaResource::make($model->{$relation})->toArray(request());
    }

    /**
     * @param  iterable<int, Model>  $images  ProductImage / ProjectImage rows with media loaded
     * @return array<int, array<string, mixed>>
     */
    protected function gallery(iterable $images): array
    {
        $out = [];
        foreach ($images as $image) {
            $media = $this->media($image, 'media');
            if ($media !== null) {
                $out[] = $media + ['image_caption' => $image->caption];
            }
        }

        return $out;
    }

    protected function iso(mixed $date): ?string
    {
        return $date?->toIso8601String();
    }
}
