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
 * Adds screenshots to a product through the normal media pipeline (content check,
 * re-encoding, WebP variants). Screenshots go to the product page gallery; --main also
 * makes the first one the card image (normally a designed image is used for cards).
 *
 *   php artisan app:attach-product-images bizos "C:\shots\overview.png|KPI overview" "C:\shots\chart.png|Daily trend" --replace
 */
class AttachProductImages extends Command
{
    protected $signature = 'app:attach-product-images {slug} {items* : "path|caption" pairs} {--replace : remove the existing gallery first} {--main : also use the first image as the product card image}';

    protected $description = 'Attach screenshots to a product (first = main image, all = gallery)';

    public function handle(MediaUploader $uploader): int
    {
        $product = Product::where('slug', $this->argument('slug'))->first();
        if (! $product) {
            $this->error('Product not found.');

            return self::FAILURE;
        }

        DB::transaction(function () use ($product, $uploader) {
            if ($this->option('replace')) {
                $product->images()->delete();
            }

            $order = (int) $product->images()->max('sort_order');
            foreach ($this->argument('items') as $i => $item) {
                [$path, $caption] = array_pad(explode('|', $item, 2), 2, null);
                if (! is_file($path)) {
                    throw new \RuntimeException("File not found: {$path}");
                }

                $file = new UploadedFile($path, basename($path), null, null, true);
                $media = $uploader->store($file, null, 'products');
                $media->setTranslation('alt', 'en', $caption ?: $product->getTranslation('name', 'en').' screenshot');
                $media->save();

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
}
