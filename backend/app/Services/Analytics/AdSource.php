<?php

namespace App\Services\Analytics;

/**
 * Which advertisement a visitor came from, read from the link they clicked
 * (?utm_source=facebook&utm_medium=paid&utm_campaign=new-year). Names only — nothing about the person.
 */
final class AdSource
{
    /** Different spellings of the same place are counted together. */
    private const SAME = ['fb' => 'facebook', 'facebook.com' => 'facebook', 'meta' => 'facebook', 'ig' => 'instagram', 'google.com' => 'google', 'adwords' => 'google', 'yt' => 'youtube'];

    /** @return array{source: string, medium: string, campaign: string}|null */
    public static function parse(mixed $query): ?array
    {
        if (! is_string($query) || $query === '' || strlen($query) > 600) {
            return null;
        }
        parse_str($query, $p);
        $source = self::clean($p['utm_source'] ?? null, 60);
        if ($source === '') {
            return null;
        }

        return [
            'source' => self::SAME[$source] ?? $source,
            'medium' => self::clean($p['utm_medium'] ?? null, 60),
            'campaign' => self::clean($p['utm_campaign'] ?? null, 100),
        ];
    }

    private static function clean(mixed $v, int $max): string
    {
        $v = is_string($v) ? mb_strtolower(trim($v)) : '';
        $v = preg_replace('/[^\p{L}\p{M}\p{N}\s._\-+&]/u', '', $v) ?? '';

        return trim(mb_substr($v, 0, $max));
    }
}
