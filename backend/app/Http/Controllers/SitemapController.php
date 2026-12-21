<?php

namespace App\Http\Controllers;

use App\Models\HelpArticle;
use App\Models\Industry;
use App\Models\JobPosition;
use App\Models\Page;
use App\Models\Post;
use App\Models\Product;
use App\Models\Project;
use App\Models\Service;
use App\Models\SiteSetting;
use App\Models\Webinar;
use App\Services\Sales\ReferralService;
use App\Support\ContentCache;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;

/** sitemap.xml (every published page, for Google) and robots.txt. */
class SitemapController extends Controller
{
    public function sitemap(): Response
    {
        $xml = Cache::remember('sitemap:'.ContentCache::version(), 3600, function () {
            $base = rtrim((string) config('app.url'), '/');
            $urls = [];
            foreach (['/', '/products', '/services', '/industries', '/contact', '/request-a-quote', '/book-a-demo', '/pricing', '/find-your-system', '/help'] as $p) {
                $urls[] = [$base.($p === '/' ? '/' : $p), null];
            }
            $features = [
                '/agent' => SiteSetting::where('key', 'assistant.enabled')->first()?->value !== false,
                '/refer-a-friend' => ReferralService::enabled(),
                '/events' => Webinar::published()->exists(),
                '/tutorials' => HelpArticle::published()->whereNotNull('video_url')->where('video_url', '!=', '')->exists(),
                '/price-calculator' => (SiteSetting::where('key', 'calculator.price')->first()?->value['enabled'] ?? false) === true,
                '/savings-calculator' => (SiteSetting::where('key', 'calculator.savings')->first()?->value['enabled'] ?? false) === true,
            ];
            foreach (array_keys(array_filter($features)) as $p) {
                $urls[] = [$base.$p, null];
            }
            foreach (Webinar::published()->get(['slug', 'updated_at']) as $w) {
                $urls[] = ["{$base}/events/{$w->slug}", $w->updated_at];
            }
            $groups = [
                '/products' => Product::class, '/services' => Service::class, '/industries' => Industry::class, '/projects' => Project::class,
                '/insights' => Post::class, '/careers' => JobPosition::class, '/help' => HelpArticle::class,
            ];
            foreach ($groups as $prefix => $model) {
                foreach ($model::published()->where('noindex', false)->get(['slug', 'updated_at']) as $item) {
                    $urls[] = ["{$base}{$prefix}/{$item->slug}", $item->updated_at];
                }
            }
            foreach (Page::published()->where('noindex', false)->where('slug', '!=', 'home')->get(['slug', 'updated_at']) as $page) {
                $urls[] = ["{$base}/{$page->slug}", $page->updated_at];
            }

            $out = '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
            foreach ($urls as [$loc, $updated]) {
                $out .= '  <url><loc>'.e($loc).'</loc>'.($updated ? '<lastmod>'.$updated->toDateString().'</lastmod>' : '')."</url>\n";
            }

            return $out.'</urlset>'."\n";
        });

        return response($xml, 200)->header('Content-Type', 'application/xml; charset=UTF-8');
    }

    public function robots(): Response
    {
        $base = rtrim((string) config('app.url'), '/');
        $body = app()->isProduction()
            ? "User-agent: *\nDisallow: /admin\nDisallow: /portal\nDisallow: /api/\nDisallow: /install\n\nSitemap: {$base}/sitemap.xml\n"
            : "User-agent: *\nDisallow: /\n"; // test copies of the site are never indexed

        return response($body, 200)->header('Content-Type', 'text/plain; charset=UTF-8');
    }
}
