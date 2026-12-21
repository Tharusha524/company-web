<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\Public\CategoryResource;
use App\Http\Resources\Public\ClientResource;
use App\Http\Resources\Public\IndustryResource;
use App\Http\Resources\Public\JobPositionResource;
use App\Http\Resources\Public\MenuItemResource;
use App\Http\Resources\Public\PageResource;
use App\Http\Resources\Public\PostResource;
use App\Http\Resources\Public\ProductResource;
use App\Http\Resources\Public\ProjectResource;
use App\Http\Resources\Public\ServiceResource;
use App\Http\Resources\Public\TeamMemberResource;
use App\Http\Resources\Public\TestimonialResource;
use App\Models\Client;
use App\Models\HelpArticle;
use App\Models\Industry;
use App\Models\JobPosition;
use App\Models\Menu;
use App\Models\Page;
use App\Models\Post;
use App\Models\PostCategory;
use App\Models\Product;
use App\Models\Project;
use App\Models\Service;
use App\Models\SiteSetting;
use App\Models\TeamMember;
use App\Models\Testimonial;
use App\Models\Webinar;
use App\Services\Reviews\GoogleReviews;
use App\Support\ContentCache;
use App\Support\TextSearch;
use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Read-only public website API. Every query is restricted to published,
 * public-safe content — including related items on detail pages.
 */
class PublicContentController extends Controller
{
    /* ---------------------------------------------------------------- */
    /* Settings & navigation */
    /* ---------------------------------------------------------------- */

    public function settings(Request $request): JsonResponse
    {
        return $this->cached($request, function () {
            $locale = app()->getLocale();

            $settings = SiteSetting::where('is_public', true)->orderBy('key')->get()
                ->mapWithKeys(fn (SiteSetting $s) => [$s->key => $s->key === 'site.texts'
                    // Website texts: English changes, then this language's own — each text falls back separately.
                    ? (object) array_merge((array) ($s->value['en'] ?? []), $locale === 'en' ? [] : (array) ($s->value[$locale] ?? []))
                    : $this->localize($s->value, $locale)]);

            // Which optional pages have something to show (the website links only to those).
            $settings['features'] = [
                'events' => Webinar::published()->where(fn ($q) => $q->where('starts_at', '>', now())->orWhereNotNull('recording_url'))->exists(),
                'tutorials' => HelpArticle::published()->whereNotNull('video_url')->where('video_url', '!=', '')->exists(),
                'price_calculator' => (SiteSetting::where('key', 'calculator.price')->first()?->value['enabled'] ?? false) === true,
                'savings_calculator' => (SiteSetting::where('key', 'calculator.savings')->first()?->value['enabled'] ?? false) === true,
                'google_reviews' => GoogleReviews::isConfigured() && SiteSetting::where('key', 'reviews.google_enabled')->first()?->value !== false,
            ];

            return ['data' => $settings];
        });
    }

    public function menu(Request $request, string $location): JsonResponse
    {
        return $this->cached($request, function () use ($location) {
            $menu = Menu::where('location', $location)->with([
                'items' => fn ($q) => $q->where('is_visible', true)->with('children'),
            ])->firstOrFail();

            return ['data' => MenuItemResource::collection($menu->items)->resolve()];
        });
    }

    public function page(Request $request, string $slug): JsonResponse
    {
        return $this->cached($request, function () use ($slug) {
            $page = Page::published()->where('slug', $slug)->with([
                'sections' => fn ($q) => $q->where('is_visible', true)->orderBy('sort_order'),
                'featuredImage', 'ogImage',
            ])->firstOrFail();

            return ['data' => PageResource::make($page)->resolve()];
        });
    }

    /* ---------------------------------------------------------------- */
    /* Products, services, industries */
    /* ---------------------------------------------------------------- */

    public function products(Request $request): JsonResponse
    {
        return $this->cached($request, fn () => [
            'data' => ProductResource::collection(
                Product::published()->ordered()->with(['category', 'logo', 'image'])->get()
            )->resolve(),
        ]);
    }

    public function product(Request $request, string $slug): JsonResponse
    {
        return $this->cached($request, function () use ($slug) {
            $product = Product::published()->where('slug', $slug)->with([
                'category', 'logo', 'image', 'ogImage', 'plans',
                'images' => fn ($q) => $q->with('media'),
                'services' => $this->publishedWith(['image']),
                'industries' => $this->publishedWith(['image']),
                'projects' => $this->publishedWith(['category', 'client', 'coverImage']),
            ])->firstOrFail();

            return ['data' => ProductResource::make($product)->detail()->resolve()];
        });
    }

    public function services(Request $request): JsonResponse
    {
        return $this->cached($request, fn () => [
            'data' => ServiceResource::collection(
                Service::published()->ordered()->with(['category', 'image'])->get()
            )->resolve(),
        ]);
    }

    public function service(Request $request, string $slug): JsonResponse
    {
        return $this->cached($request, function () use ($slug) {
            $service = Service::published()->where('slug', $slug)->with([
                'category', 'image', 'ogImage',
                'products' => $this->publishedWith(['logo', 'image']),
                'projects' => $this->publishedWith(['category', 'client', 'coverImage']),
            ])->firstOrFail();

            return ['data' => ServiceResource::make($service)->detail()->resolve()];
        });
    }

    public function industries(Request $request): JsonResponse
    {
        return $this->cached($request, fn () => [
            'data' => IndustryResource::collection(
                Industry::published()->ordered()->with(['image', 'products' => $this->publishedWith([])])->get()
            )->resolve(),
        ]);
    }

    public function industry(Request $request, string $slug): JsonResponse
    {
        return $this->cached($request, function () use ($slug) {
            $industry = Industry::published()->where('slug', $slug)->with([
                'image', 'ogImage',
                'services' => $this->publishedWith(['image']),
                'products' => $this->publishedWith(['logo', 'image']),
                'projects' => $this->publishedWith(['category', 'client', 'coverImage']),
            ])->firstOrFail();

            return ['data' => IndustryResource::make($industry)->detail()->resolve()];
        });
    }

    /* ---------------------------------------------------------------- */
    /* Projects / case studies */
    /* ---------------------------------------------------------------- */

    public function projects(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'category' => ['nullable', 'string', 'max:191'],
            'featured' => ['nullable', 'boolean'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        return $this->cached($request, function () use ($filters) {
            $projects = Project::published()
                ->with(['category', 'client', 'coverImage'])
                ->when($filters['category'] ?? null, fn (Builder $q, $slug) => $q->whereHas('category', fn ($c) => $c->where('slug', $slug)))
                ->when(isset($filters['featured']), fn (Builder $q) => $q->where('is_featured', (bool) $filters['featured']))
                ->orderByDesc('is_featured')->ordered()
                ->paginate($filters['per_page'] ?? 12);

            return ProjectResource::collection($projects)->response()->getData(true);
        });
    }

    public function project(Request $request, string $slug): JsonResponse
    {
        return $this->cached($request, function () use ($slug) {
            $project = Project::published()->where('slug', $slug)->with([
                'category', 'client', 'coverImage', 'ogImage',
                'images' => fn ($q) => $q->with('media'),
                'services' => $this->publishedWith(['image']),
                'products' => $this->publishedWith(['logo', 'image']),
                'industries' => $this->publishedWith(['image']),
            ])->firstOrFail();

            return ['data' => ProjectResource::make($project)->detail()->resolve()];
        });
    }

    /* ---------------------------------------------------------------- */
    /* Insights (blog) */
    /* ---------------------------------------------------------------- */

    public function insights(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'category' => ['nullable', 'string', 'max:191'],
            'tag' => ['nullable', 'string', 'max:191'],
            'search' => ['nullable', 'string', 'max:100'],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:50'],
        ]);

        return $this->cached($request, function () use ($filters) {
            $posts = Post::published()
                ->with(['category', 'tags', 'coverImage', 'author:id,name'])
                ->when($filters['category'] ?? null, fn (Builder $q, $slug) => $q->whereHas('category', fn ($c) => $c->where('slug', $slug)))
                ->when($filters['tag'] ?? null, fn (Builder $q, $slug) => $q->whereHas('tags', fn ($t) => $t->where('slug', $slug)))
                ->when($filters['search'] ?? null, fn (Builder $q, string $term) => TextSearch::apply($q, ['title', 'excerpt'], $term))
                ->latest('published_at')
                ->paginate($filters['per_page'] ?? 9);

            return PostResource::collection($posts)->response()->getData(true);
        });
    }

    public function insight(Request $request, string $slug): JsonResponse
    {
        return $this->cached($request, function () use ($slug) {
            $post = Post::published()->where('slug', $slug)
                ->with(['category', 'tags', 'coverImage', 'ogImage', 'author:id,name'])
                ->firstOrFail();

            $related = Post::published()->whereKeyNot($post->getKey())
                ->when($post->post_category_id, fn (Builder $q, $id) => $q->where('post_category_id', $id))
                ->with(['category', 'coverImage'])
                ->latest('published_at')->limit(3)->get();

            return [
                'data' => PostResource::make($post)->detail()->resolve(),
                'related' => PostResource::collection($related)->resolve(),
            ];
        });
    }

    public function insightCategories(Request $request): JsonResponse
    {
        return $this->cached($request, fn () => [
            'data' => CategoryResource::collection(
                PostCategory::whereHas('posts', fn ($q) => $q->published())->orderBy('sort_order')->get()
            )->resolve(),
        ]);
    }

    /* ---------------------------------------------------------------- */
    /* People & trust */
    /* ---------------------------------------------------------------- */

    public function team(Request $request): JsonResponse
    {
        return $this->cached($request, fn () => [
            'data' => TeamMemberResource::collection(
                TeamMember::where('is_visible', true)->with('photo')->orderByDesc('is_leadership')->orderBy('sort_order')->get()
            )->resolve(),
        ]);
    }

    public function testimonials(Request $request): JsonResponse
    {
        return $this->cached($request, fn () => [
            'data' => TestimonialResource::collection(
                Testimonial::publiclyVisible()->with('photo')->orderBy('sort_order')->get()
            )->resolve(),
        ]);
    }

    public function clients(Request $request): JsonResponse
    {
        return $this->cached($request, fn () => [
            'data' => ClientResource::collection(
                Client::publiclyVisible()->with('logo')->orderBy('sort_order')->get()
            )->resolve(),
        ]);
    }

    /* ---------------------------------------------------------------- */
    /* Careers */
    /* ---------------------------------------------------------------- */

    public function careers(Request $request): JsonResponse
    {
        return $this->cached($request, fn () => [
            'data' => JobPositionResource::collection($this->openPositions()->ordered()->get())->resolve(),
        ]);
    }

    public function career(Request $request, string $slug): JsonResponse
    {
        return $this->cached($request, fn () => [
            'data' => JobPositionResource::make(
                $this->openPositions()->where('slug', $slug)->with('ogImage')->firstOrFail()
            )->detail()->resolve(),
        ]);
    }

    /* ---------------------------------------------------------------- */
    /* Helpers */
    /* ---------------------------------------------------------------- */

    /** Published + not past the closing date. */
    private function openPositions(): Builder
    {
        return JobPosition::published()->where(fn ($q) => $q->whereNull('closing_date')->orWhereDate('closing_date', '>=', today()));
    }

    /**
     * Constraint for related content on detail pages: published items only.
     *
     * @param  array<int, string>  $with
     */
    private function publishedWith(array $with): Closure
    {
        return fn (Relation $q) => $q->published()->ordered()->with($with);
    }

    /** Settings values may be {"en": "...", "si": "..."}; pick the current language, falling back to English. */
    private function localize(mixed $value, string $locale): mixed
    {
        if (is_array($value) && array_key_exists('en', $value) && array_diff(array_keys($value), ['en', 'si', 'ta']) === []) {
            return $value[$locale] ?? $value['en'];
        }

        return $value;
    }

    /** @param Closure(): array<string, mixed> $build */
    private function cached(Request $request, Closure $build): JsonResponse
    {
        return response()
            ->json(ContentCache::remember($request, $build))
            ->header('Cache-Control', 'public, max-age=60');
    }
}
