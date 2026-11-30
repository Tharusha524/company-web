<?php

namespace App\Console\Commands;

use App\Models\Product;
use App\Models\ProductImage;
use App\Services\Media\MediaUploader;
use App\Support\ContentCache;
use Illuminate\Console\Command;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;

/**
 * Adds images to a product through the normal media pipeline (content check,
 * re-encoding, WebP variants). By default they go to the product page gallery
 * (screenshots). --card instead sets the single image used on product cards
 * (home cylinder, products page) and leaves the gallery alone; --focal=x,y (0–1)
 * keeps that part of the photo in view when it is cropped.
 *
 *   php artisan app:attach-product-images bizos "C:\shots\overview.png|KPI overview" "C:\shots\chart.png|Daily trend" --replace
 *   php artisan app:attach-product-images payroll-system "C:\photos\payroll.jpg|Team reviewing payroll" --card --focal=0.5,0.3
 */
class AttachProductImages extends Command
{
    protected $signature = 'app:attach-product-images {slug} {items* : "path|caption" pairs} {--replace : remove the existing gallery first} {--main : also use the first image as the product card image} {--card : only set the product card image (not the gallery)} {--focal= : focal point x,y between 0 and 1}';

    protected $description = 'Attach screenshots to a product (first = main image, all = gallery)';

    public function handle(MediaUploader $uploader): int
    {
        $product = Product::where('slug', $this->argument('slug'))->first();
        if (! $product) {
            $this->error('Product not found.');

            return self::FAILURE;
        }

        $focal = null;
        if ($this->option('focal') !== null) {
            $focal = array_map('floatval', explode(',', (string) $this->option('focal')));
            if (count($focal) !== 2 || min($focal) < 0 || max($focal) > 1) {
                $this->error('--focal must be x,y between 0 and 1.');

                return self::FAILURE;
            }
        }

        if ($this->option('card')) {
            [$path, $caption] = array_pad(explode('|', $this->argument('items')[0], 2), 2, null);
            if (! is_file($path)) {
                $this->error("File not found: {$path}");

                return self::FAILURE;
            }
            $media = $this->upload($uploader, $product, $path, $caption, $focal);
            $product->forceFill(['image_id' => $media->id])->saveQuietly();
            ContentCache::flush();
            $this->info("Card image set for {$product->getTranslation('name', 'en')} ({$media->width}×{$media->height})");

            return self::SUCCESS;
        }

        DB::transaction(function () use ($product, $uploader, $focal) {
            if ($this->option('replace')) {
                $product->images()->delete();
            }

            $order = (int) $product->images()->max('sort_order');
            foreach ($this->argument('items') as $i => $item) {
                [$path, $caption] = array_pad(explode('|', $item, 2), 2, null);
                if (! is_file($path)) {
                    throw new \RuntimeException("File not found: {$path}");
                }

                $media = $this->upload($uploader, $product, $path, $caption, $focal);

                ProductImage::create([
                    'product_id' => $product->id,
                    'media_id' => $media->id,
                    'caption' => $caption ? ['en' => $caption] : null,
                    'sort_order' => ++$order,
                ]);

                if ($i === 0 && $this->option('main')) {
                    $product->forceFill(['image_id' => $media->id])->saveQuietly();
                }
                $this->line("  added {$media->original_name} ({$media->width}×{$media->height})");
            }
        });

        ContentCache::flush();
        $this->info('Done: '.$product->images()->count().' images on '.$product->getTranslation('name', 'en'));

        return self::SUCCESS;
    }

    /** @param  array{0: float, 1: float}|null  $focal */
    private function upload(MediaUploader $uploader, Product $product, string $path, ?string $caption, ?array $focal): \App\Models\Media
    {
        $file = new UploadedFile($path, basename($path), null, null, true);
        $media = $uploader->store($file, null, 'products');
        $media->setTranslation('alt', 'en', $caption ?: $product->getTranslation('name', 'en'));
        if ($focal) {
            $media->forceFill(['focal_x' => $focal[0], 'focal_y' => $focal[1]]);
        }
        $media->save();

        return $media;
    }
}
