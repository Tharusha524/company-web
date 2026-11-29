<?php

namespace App\Models\Concerns;

use App\Support\PlaceholderGuard;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\ValidationException;

/**
 * Draft / published / archived workflow with reliable scheduled publishing:
 * an item is public only when status = published AND published_at <= now.
 * No background job is needed, so it works on hosting without queue workers.
 */
trait Publishable
{
    public const STATUS_DRAFT = 'draft';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_ARCHIVED = 'archived';

    public function initializePublishable(): void
    {
        $this->mergeCasts(['published_at' => 'datetime']);
    }

    /** Content that still contains placeholders like "[ADD APPROVED …]" can never be published. */
    public static function bootPublishable(): void
    {
        static::saving(function (Model $model) {
            if ($model->status !== self::STATUS_PUBLISHED) {
                return;
            }

            $found = PlaceholderGuard::find($model);
            if ($found !== []) {
                throw ValidationException::withMessages([
                    'status' => 'Replace these placeholders before publishing: '.implode(', ', $found),
                ]);
            }
        });
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where($this->qualifyColumn('status'), self::STATUS_PUBLISHED)
            ->whereNotNull($this->qualifyColumn('published_at'))
            ->where($this->qualifyColumn('published_at'), '<=', now());
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy($this->qualifyColumn('sort_order'))->orderBy($this->qualifyColumn('id'));
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED
            && $this->published_at !== null
            && $this->published_at->lte(now());
    }
}
