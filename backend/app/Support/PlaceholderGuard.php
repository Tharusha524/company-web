<?php

namespace App\Support;

use App\Models\Page;
use Illuminate\Database\Eloquent\Model;

/**
 * Detects development placeholders such as "[ADD APPROVED MISSION STATEMENT]"
 * or "[PLACEHOLDER]" so unfinished content can never be published by accident.
 */
final class PlaceholderGuard
{
    public const PATTERN = '/\[(?:ADD|PLACEHOLDER|TODO)\b[^\]]*\]/i';

    /** @return array<int, string> the placeholders found (empty when the content is clean) */
    public static function find(Model $model): array
    {
        $haystack = json_encode($model->getAttributes(), JSON_UNESCAPED_UNICODE) ?: '';

        if ($model instanceof Page && $model->exists) {
            $haystack .= json_encode($model->sections()->pluck('data')->all(), JSON_UNESCAPED_UNICODE);
        }

        preg_match_all(self::PATTERN, $haystack, $matches);

        return array_values(array_unique($matches[0]));
    }
}
