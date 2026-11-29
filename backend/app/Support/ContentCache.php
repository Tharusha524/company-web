<?php

namespace App\Support;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

/**
 * Caches public API responses. Every content change bumps a version number,
 * which makes all old cache entries unreachable at once — works with the
 * file/database cache drivers available on shared hosting (no cache tags needed).
 */
final class ContentCache
{
    private const VERSION_KEY = 'public-content-version';

    private const TTL_SECONDS = 600;

    public static function version(): int
    {
        return (int) Cache::rememberForever(self::VERSION_KEY, fn () => 1);
    }

    public static function flush(): void
    {
        Cache::forever(self::VERSION_KEY, self::version() + 1);
    }

    /**
     * @template T
     *
     * @param  Closure(): T  $callback
     * @return T
     */
    public static function remember(Request $request, Closure $callback): mixed
    {
        $query = $request->query();
        ksort($query);

        $key = sprintf('public:%d:%s:%s:%s', self::version(), app()->getLocale(), $request->path(), md5(http_build_query($query)));

        // Store plain arrays only. Laravel refuses to unserialize objects from the cache
        // (a security feature), so Collections/Resources must be flattened first.
        return Cache::remember($key, self::TTL_SECONDS, fn () => self::toPlain($callback()));
    }

    private static function toPlain(mixed $value): mixed
    {
        return json_decode(json_encode($value, JSON_THROW_ON_ERROR), true, flags: JSON_THROW_ON_ERROR);
    }
}
