<?php

namespace App\Models\Concerns;

use App\Support\ContentCache;

/** Any change to this model's data clears the public API cache. */
trait FlushesPublicCache
{
    public static function bootFlushesPublicCache(): void
    {
        foreach (['saved', 'deleted', 'restored'] as $event) {
            if ($event === 'restored' && ! method_exists(static::class, 'restore')) {
                continue;
            }
            static::registerModelEvent($event, fn () => ContentCache::flush());
        }
    }
}
