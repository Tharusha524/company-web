<?php

namespace App\Services\Analytics;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Counts one page view. Cookieless and anonymous: the visitor is identified only by a
 * hash of (daily secret + IP + browser), which cannot be reversed and changes every day.
 */
final class Tracker
{
    private const BOTS = '/bot|crawl|spider|slurp|preview|monitor|headless|lighthouse|curl|wget|python|java\/|httpclient|facebookexternalhit/i';

    public static function isBot(?string $userAgent): bool
    {
        return $userAgent === null || $userAgent === '' || preg_match(self::BOTS, $userAgent) === 1;
    }

    /** Turns a referrer URL into a short source name ("google.com", "Direct"). */
    public static function source(?string $referrer, string $ownHost): string
    {
        $host = $referrer ? parse_url($referrer, PHP_URL_HOST) : null;
        if (! is_string($host) || $host === '') {
            return 'Direct';
        }
        $host = strtolower(preg_replace('/^www\./i', '', $host) ?? $host);
        $own = strtolower(preg_replace('/^www\./i', '', $ownHost) ?? $ownHost);

        return $host === $own ? 'Direct' : mb_substr($host, 0, 100);
    }

    public static function record(string $path, ?string $referrer, ?string $ip, ?string $userAgent, string $ownHost): void
    {
        $date = CarbonImmutable::now(config('app.timezone'))->toDateString();
        $hash = sha1(config('app.key').'|'.$date.'|'.$ip.'|'.$userAgent);
        $mobile = $userAgent !== null && preg_match('/Mobi|Android|iPhone|iPad/i', $userAgent) === 1 ? 1 : 0;
        $source = self::source($referrer, $ownHost);

        DB::transaction(function () use ($date, $hash, $mobile, $path, $source) {
            $isNewVisitor = DB::table('analytics_visitors')->insertOrIgnore(['date' => $date, 'hash' => $hash]) === 1;

            self::increment('analytics_daily', ['date' => $date], [
                'views' => 1,
                'visitors' => $isNewVisitor ? 1 : 0,
                'mobile_views' => $mobile,
            ]);
            self::increment('analytics_pages', ['date' => $date, 'path' => $path], ['views' => 1]);
            // Count where visitors come from once per visit, not on every page.
            if ($isNewVisitor || $source !== 'Direct') {
                self::increment('analytics_sources', ['date' => $date, 'source' => $source], ['views' => 1]);
            }
        });
    }

    /** @param array{source: string, medium: string, campaign: string} $ad */
    public static function recordCampaign(array $ad): void
    {
        self::increment('analytics_campaigns', ['date' => CarbonImmutable::now(config('app.timezone'))->toDateString()] + $ad, ['visits' => 1]);
    }

    /** @param array<string, mixed> $keys  @param array<string, int> $counts */
    private static function increment(string $table, array $keys, array $counts): void
    {
        DB::table($table)->insertOrIgnore($keys + array_map(fn () => 0, $counts));
        $updates = [];
        foreach ($counts as $column => $by) {
            if ($by > 0) {
                $updates[$column] = DB::raw("{$column} + {$by}");
            }
        }
        if ($updates) {
            DB::table($table)->where($keys)->update($updates);
        }
    }
}
