<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\HelpArticle;
use App\Models\Product;
use App\Support\ContentCache;
use App\Support\TextSearch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Public help centre: guides and videos, grouped by product. */
class HelpController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $f = $request->validate(['product' => ['nullable', 'string', 'max:191'], 'search' => ['nullable', 'string', 'max:100'], 'video' => ['nullable', 'boolean']]);

        $data = ContentCache::remember($request, function () use ($f) {
            $articles = HelpArticle::published()
                ->with('product:id,name,slug,icon')
                ->when($f['product'] ?? null, fn ($q, $slug) => $q->whereHas('product', fn ($p) => $p->where('slug', $slug)))
                ->when(! empty($f['video']), fn ($q) => $q->whereNotNull('video_url')->where('video_url', '!=', ''))
                ->when($f['search'] ?? null, fn ($q, $term) => TextSearch::apply($q, ['title', 'summary', 'body'], $term))
                ->orderByDesc('is_featured')->orderBy('sort_order')->orderBy('id')
                ->limit(200)->get();

            return [
                'data' => $articles->map(fn (HelpArticle $a) => $this->summary($a))->values(),
                'products' => Product::published()->ordered()->whereHas('helpArticles', fn ($q) => $q->published())->get(['id', 'name', 'slug', 'icon'])
                    ->map(fn ($p) => ['name' => $p->name, 'slug' => $p->slug, 'icon' => $p->icon])->values(),
            ];
        });

        return response()->json($data)->header('Cache-Control', 'public, max-age=60');
    }

    public function show(Request $request, string $slug): JsonResponse
    {
        $data = ContentCache::remember($request, function () use ($slug) {
            $a = HelpArticle::published()->where('slug', $slug)->with('product:id,name,slug,icon')->firstOrFail();
            $related = HelpArticle::published()->whereKeyNot($a->id)->where('product_id', $a->product_id)->orderBy('sort_order')->limit(5)->get();

            return ['data' => $this->summary($a) + [
                'body' => $a->body ? clean($a->body, 'cms') : null,
                'updated_at' => $a->updated_at?->toIso8601String(),
                'seo' => ['title' => $a->seo_title ?: $a->title, 'description' => $a->seo_description ?: $a->summary, 'noindex' => (bool) $a->noindex],
                'related' => $related->map(fn ($r) => ['title' => $r->title, 'slug' => $r->slug])->values(),
            ]];
        });

        return response()->json($data)->header('Cache-Control', 'public, max-age=60');
    }

    /** @return array<string, mixed> */
    private function summary(HelpArticle $a): array
    {
        return [
            'title' => $a->title, 'slug' => $a->slug, 'summary' => $a->summary, 'is_featured' => $a->is_featured,
            'has_video' => (bool) $a->video_url,
            'video_url' => $a->video_url,
            'product' => $a->product ? ['name' => $a->product->name, 'slug' => $a->product->slug, 'icon' => $a->product->icon] : null,
        ];
    }
}
