<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Media;
use App\Models\Product;
use App\Models\ProductImage;
use App\Support\ActivityLogger;
use App\Support\ContentCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

/**
 * Screenshots shown on a product's page ("Explore"). The list is saved as a whole:
 * the order sent is the order shown, captions are plain text, only images are allowed.
 */
class ProductGalleryController extends Controller
{
    public function show(int $id): JsonResponse
    {
        Gate::authorize('products.manage');

        return response()->json(['data' => $this->present(Product::withTrashed()->findOrFail($id))]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('products.manage');
        $product = Product::withTrashed()->findOrFail($id);

        $data = $request->validate([
            'items' => ['present', 'array', 'max:40'],
            'items.*.media_id' => ['required', 'integer', 'distinct', 'exists:media,id'],
            'items.*.caption' => ['nullable', 'string', 'max:191'],
        ]);

        $ids = array_column($data['items'], 'media_id');
        $notImages = Media::whereIn('id', $ids)->where('mime_type', 'not like', 'image/%')->exists();
        if ($notImages) {
            throw ValidationException::withMessages(['items' => 'Only images can be used as screenshots.']);
        }

        DB::transaction(function () use ($product, $data) {
            $product->images()->delete();
            foreach ($data['items'] as $i => $item) {
                $caption = trim(strip_tags((string) ($item['caption'] ?? '')));
                ProductImage::create([
                    'product_id' => $product->id,
                    'media_id' => $item['media_id'],
                    'caption' => $caption !== '' ? ['en' => $caption] : null,
                    'sort_order' => $i + 1,
                ]);
            }
        });

        ContentCache::flush();
        ActivityLogger::log('content_updated', $product, "Products: screenshots updated for “{$product->getTranslation('name', 'en')}”", ['count' => count($ids)]);

        return response()->json(['data' => $this->present($product)]);
    }

    /** @return array<int, array<string, mixed>> */
    private function present(Product $product): array
    {
        return $product->images()->with('media')->orderBy('sort_order')->get()
            ->filter(fn (ProductImage $img) => $img->media !== null)
            ->map(fn (ProductImage $img) => [
                'media_id' => $img->media_id,
                'caption' => $img->getTranslation('caption', 'en', false) ?: null,
                'url' => Storage::disk($img->media->disk)->url($img->media->path()),
                'width' => $img->media->width,
                'height' => $img->media->height,
                'original_name' => $img->media->original_name,
            ])->values()->all();
    }
}
