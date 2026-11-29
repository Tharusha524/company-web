<?php

namespace App\Services\Media;

use GdImage;
use RuntimeException;

/**
 * Re-encodes uploaded images with GD. Re-encoding:
 *  - removes EXIF/GPS metadata and anything hidden after the image data,
 *  - fixes camera rotation,
 *  - produces responsive WebP variants.
 */
final class ImageProcessor
{
    /** Widths generated for responsive images. */
    public const VARIANT_WIDTHS = [480, 960, 1600];

    private const MAX_PIXELS = 40_000_000; // refuse decompression bombs

    /** @return array{image: GdImage, width: int, height: int} */
    public function load(string $path, string $mime): array
    {
        $info = @getimagesize($path);
        if ($info === false || $info[0] < 1 || $info[1] < 1) {
            throw new RuntimeException('The file is not a valid image.');
        }
        if ($info[0] * $info[1] > self::MAX_PIXELS) {
            throw new RuntimeException('The image dimensions are too large.');
        }

        $image = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($path),
            'image/png' => @imagecreatefrompng($path),
            'image/webp' => @imagecreatefromwebp($path),
            default => false,
        };
        if (! $image instanceof GdImage) {
            throw new RuntimeException('The image could not be read.');
        }

        if ($mime === 'image/jpeg') {
            $image = $this->fixOrientation($image, $path);
        }

        imagepalettetotruecolor($image);
        imagealphablending($image, false);
        imagesavealpha($image, true);

        return ['image' => $image, 'width' => imagesx($image), 'height' => imagesy($image)];
    }

    /** Writes the cleaned original in its own format. */
    public function saveOriginal(GdImage $image, string $mime, string $target): void
    {
        $ok = match ($mime) {
            'image/jpeg' => imagejpeg($image, $target, 88),
            'image/png' => imagepng($image, $target, 7),
            'image/webp' => imagewebp($image, $target, 85),
            default => false,
        };
        if (! $ok) {
            throw new RuntimeException('The image could not be saved.');
        }
    }

    /** Writes a WebP copy scaled down to $width (never scaled up). Returns the height. */
    public function saveWebpVariant(GdImage $image, int $width, string $target): int
    {
        $srcW = imagesx($image);
        $srcH = imagesy($image);
        $height = (int) round($srcH * ($width / $srcW));

        $canvas = imagecreatetruecolor($width, $height);
        imagealphablending($canvas, false);
        imagesavealpha($canvas, true);
        imagecopyresampled($canvas, $image, 0, 0, 0, 0, $width, $height, $srcW, $srcH);

        if (! imagewebp($canvas, $target, 80)) {
            throw new RuntimeException('The image variant could not be saved.');
        }

        return $height;
    }

    private function fixOrientation(GdImage $image, string $path): GdImage
    {
        if (! function_exists('exif_read_data')) {
            return $image;
        }

        $orientation = (int) (@exif_read_data($path)['Orientation'] ?? 1);

        $rotated = match ($orientation) {
            3 => imagerotate($image, 180, 0),
            6 => imagerotate($image, -90, 0),
            8 => imagerotate($image, 90, 0),
            default => $image,
        };

        return $rotated instanceof GdImage ? $rotated : $image;
    }
}
