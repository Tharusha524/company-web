<?php

namespace App\Services\Media;

use Illuminate\Support\Facades\DB;

/** Finds where a media file is used, so it is never deleted while still referenced. */
final class MediaReferences
{
    /** @var array<string, array<int, string>> table => media columns */
    private const COLUMNS = [
        'pages' => ['featured_image_id', 'og_image_id'],
        'services' => ['image_id', 'og_image_id'],
        'products' => ['logo_id', 'image_id', 'og_image_id'],
        'product_images' => ['media_id'],
        'industries' => ['image_id', 'og_image_id'],
        'clients' => ['logo_id'],
        'projects' => ['cover_image_id', 'og_image_id'],
        'project_images' => ['media_id'],
        'posts' => ['cover_image_id', 'og_image_id'],
        'team_members' => ['photo_id'],
        'testimonials' => ['photo_id'],
        'job_positions' => ['og_image_id'],
    ];

    /** @return array<int, array{table: string, column: string, count: int}> */
    public static function find(int $mediaId): array
    {
        $usages = [];
        foreach (self::COLUMNS as $table => $columns) {
            foreach ($columns as $column) {
                $count = DB::table($table)->where($column, $mediaId)->count();
                if ($count > 0) {
                    $usages[] = ['table' => $table, 'column' => $column, 'count' => $count];
                }
            }
        }

        return $usages;
    }
}
