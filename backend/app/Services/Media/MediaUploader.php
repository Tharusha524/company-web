<?php

namespace App\Services\Media;

use App\Models\Media;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Stores media-library uploads safely:
 * real content type check, random file names, re-encoded images, WebP variants.
 */
final class MediaUploader
{
    /** Allowed real (content-detected) types => stored extension. SVG is deliberately not allowed (can carry scripts). */
    public const ALLOWED = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'application/pdf' => 'pdf',
    ];

    public function __construct(private readonly ImageProcessor $images) {}

    public function store(UploadedFile $file, ?int $userId, ?string $folder = null): Media
    {
        $mime = self::detectMime($file->getRealPath());
        $extension = self::ALLOWED[$mime] ?? throw new RuntimeException('This file type is not allowed.');

        $disk = Storage::disk('public');
        $directory = 'media/'.now()->format('Y/m');
        $basename = Str::lower(Str::random(32));
        $filename = "{$basename}.{$extension}";
        $disk->makeDirectory($directory);

        $width = $height = null;
        $variants = [];

        try {
            if (str_starts_with($mime, 'image/')) {
                ['image' => $image, 'width' => $width, 'height' => $height] = $this->images->load($file->getRealPath(), $mime);
                $this->images->saveOriginal($image, $mime, $disk->path("{$directory}/{$filename}"));

                foreach (ImageProcessor::VARIANT_WIDTHS as $w) {
                    if ($w >= $width) {
                        continue;
                    }
                    $variantPath = "{$directory}/{$basename}-{$w}.webp";
                    $h = $this->images->saveWebpVariant($image, $w, $disk->path($variantPath));
                    $variants[] = ['path' => $variantPath, 'width' => $w, 'height' => $h, 'format' => 'webp'];
                }
            } else {
                $disk->putFileAs($directory, $file, $filename);
            }

            return DB::transaction(fn () => Media::create([
                'disk' => 'public',
                'directory' => $directory,
                'filename' => $filename,
                'original_name' => Str::limit(basename($file->getClientOriginalName()), 250, ''),
                'mime_type' => $mime,
                'extension' => $extension,
                'size' => $disk->size("{$directory}/{$filename}"),
                'width' => $width,
                'height' => $height,
                'variants' => $variants ?: null,
                'folder' => $folder,
                'uploaded_by' => $userId,
            ]));
        } catch (\Throwable $e) {
            // Never leave orphan files behind.
            $disk->delete(array_merge(["{$directory}/{$filename}"], array_column($variants, 'path')));
            throw $e;
        }
    }

    public function delete(Media $media): void
    {
        $disk = Storage::disk($media->disk);
        $disk->delete(array_merge([$media->path()], array_column($media->variants ?? [], 'path')));
        $media->delete();
    }

    /** MIME type from the file's actual bytes, not the browser-supplied header or extension. */
    public static function detectMime(string $path): string
    {
        return (string) (new \finfo(FILEINFO_MIME_TYPE))->file($path);
    }
}
