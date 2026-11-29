<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;

/**
 * Case-insensitive search inside translatable JSON columns.
 *
 * Plain LIKE on the raw JSON does not work on MySQL/MariaDB: JSON columns use a
 * binary (case-sensitive) collation and store non-English text (Sinhala, Tamil)
 * as \u escapes. So we extract the real value for the current language (and
 * English as fallback) and compare lower-cased text.
 */
final class TextSearch
{
    /** @param array<int, string> $fields translatable JSON columns */
    public static function apply(Builder $query, array $fields, string $term): Builder
    {
        $like = '%'.mb_strtolower(addcslashes($term, '%_\\')).'%';
        $locales = array_unique([app()->getLocale(), 'en']);
        $grammar = $query->getQuery()->getGrammar();

        return $query->where(function (Builder $w) use ($fields, $locales, $like, $grammar, $query) {
            foreach ($fields as $field) {
                foreach ($locales as $locale) {
                    $column = $grammar->wrap($query->qualifyColumn($field).'->'.$locale);
                    $w->orWhereRaw("LOWER({$column}) LIKE ?", [$like]);
                }
            }
        });
    }
}
