<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\HelpArticle;
use App\Models\Industry;
use App\Models\Page;
use App\Models\Post;
use App\Models\Product;
use App\Models\Project;
use App\Models\Service;
use App\Support\ContentCache;
use App\Support\TextSearch;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Site search over published content only. Uses the database (no external
 * search service). Wildcards in the visitor's text are escaped.
 */
class SearchController extends Controller
{
    private const LIMIT = 6;

    public function __invoke(Request $request): JsonResponse
    {
        $q = trim((string) $request->validate(['q' => ['required', 'string', 'min:2', 'max:100']])['q']);

        $results = ContentCache::remember($request, function () use ($q) {
            $like = '%'.addcslashes($q, '%_\\').'%';

            $groups = [
                'products' => [Product::class, 'name', 'summary', fn (Model $m) => "/products/{$m->slug}"],
                'services' => [Service::class, 'title', 'summary', fn (Model $m) => "/services/{$m->slug}"],
                'industries' => [Industry::class, 'name', 'summary', fn (Model $m) => "/industries/{$m->slug}"],
                'projects' => [Project::class, 'title', 'summary', fn (Model $m) => "/projects/{$m->slug}"],
                'insights' => [Post::class, 'title', 'excerpt', fn (Model $m) => "/insights/{$m->slug}"],
                'help' => [HelpArticle::class, 'title', 'summary', fn (Model $m) => "/help/{$m->slug}"],
                'pages' => [Page::class, 'title', 'excerpt', fn (Model $m) => '/'.$m->slug],
            ];

            $out = [];
            foreach ($groups as $group => [$model, $titleField, $textField, $url]) {
                $out[$group] = $model::published()
                    ->when($model === Page::class, fn (Builder $query) => $query->where('slug', '!=', 'home'))
                    ->tap(fn (Builder $query) => TextSearch::apply($query, [$titleField, $textField], $q))
                    ->ordered()
                    ->limit(self::LIMIT)
                    ->get()
                    ->map(fn (Model $m) => [
                        'title' => $m->{$titleField},
                        'text' => $m->{$textField},
                        'url' => $url($m),
                    ])
                    ->values()
                    ->all();
            }

            return ['data' => $out, 'meta' => ['query' => $q, 'total' => array_sum(array_map('count', $out))]];
        });

        return response()->json($results)->header('Cache-Control', 'public, max-age=60');
    }
}
