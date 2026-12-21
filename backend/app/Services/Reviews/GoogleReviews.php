<?php

namespace App\Services\Reviews;

use App\Models\SiteSetting;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * DIO's star rating and latest reviews from Google (Places API). Off until GOOGLE_PLACES_API_KEY
 * and GOOGLE_PLACE_ID are in .env. Always what Google says: nothing can be edited here.
 */
final class GoogleReviews
{
    private const KEY = 'google-reviews';

    public static function isConfigured(): bool
    {
        return filled(config('services.google_places.key')) && filled(config('services.google_places.place_id'));
    }

    /** @return array{rating: float, count: int, url: ?string, reviews: array<int, array<string, mixed>>}|null */
    public static function get(): ?array
    {
        if (! self::isConfigured() || SiteSetting::where('key', 'reviews.google_enabled')->first()?->value === false) {
            return null;
        }

        $cached = Cache::get(self::KEY);
        if ($cached === null) {
            $cached = self::fetch();
            // Kept briefly so one busy hour is one request; after a failure, try again in 10 minutes.
            Cache::put(self::KEY, $cached ?? [], $cached ? 3600 : 600);
        }

        return $cached ?: null;
    }

    private static function fetch(): ?array
    {
        try {
            $r = Http::timeout(6)->withHeaders([
                'X-Goog-Api-Key' => (string) config('services.google_places.key'),
                'X-Goog-FieldMask' => 'rating,userRatingCount,googleMapsUri,reviews',
            ])->get('https://places.googleapis.com/v1/places/'.rawurlencode((string) config('services.google_places.place_id')));
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
        if (! $r->successful() || ! is_numeric($r->json('rating'))) {
            logger()->warning('Google reviews could not be loaded', ['status' => $r->status()]);

            return null;
        }
        $web = fn (mixed $u) => is_string($u) && str_starts_with($u, 'https://') ? $u : null;

        return [
            'rating' => round((float) $r->json('rating'), 1),
            'count' => (int) $r->json('userRatingCount'),
            'url' => $web($r->json('googleMapsUri')),
            'reviews' => collect((array) $r->json('reviews'))->map(fn ($v) => [
                'author' => (string) ($v['authorAttribution']['displayName'] ?? ''),
                'author_url' => $web($v['authorAttribution']['uri'] ?? null),
                'rating' => (int) ($v['rating'] ?? 0),
                'text' => (string) ($v['originalText']['text'] ?? $v['text']['text'] ?? ''),
                'when' => (string) ($v['relativePublishTimeDescription'] ?? ''),
            ])->filter(fn ($v) => $v['author'] !== '' && $v['text'] !== '')->values()->take(5)->all(),
        ];
    }
}
