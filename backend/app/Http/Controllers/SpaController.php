<?php

namespace App\Http\Controllers;

use App\Models\Redirect;
use App\Support\ContentCache;
use App\Support\Seo\PageMeta;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;

/**
 * Serves the website (the built React app) for every page address, with the right title,
 * description and preview image already in the HTML, the right status code (404 for
 * unknown addresses), and real 301 redirects for old addresses (Admin → Redirects).
 */
class SpaController extends Controller
{
    public function __invoke(Request $request): Response|\Illuminate\Http\RedirectResponse
    {
        $path = '/'.trim($request->path(), '/');

        $redirect = Redirect::where('from_path', $path)->where('is_active', true)->first();
        if ($redirect) {
            $redirect->newQuery()->whereKey($redirect->id)->update(['hits' => $redirect->hits + 1, 'last_hit_at' => now()]);

            return redirect($redirect->to_path, $redirect->status_code);
        }

        $shell = (string) config('app.spa_shell');
        if (! is_file($shell)) {
            return response('The website files are not installed yet. Run the deployment package build (see docs/DEPLOYMENT.md).', 503);
        }

        $meta = Cache::remember('spa-meta:'.ContentCache::version().':'.md5($path), 600, fn () => PageMeta::for($path));
        $html = str_replace('<!--seo-->', $this->tags($meta, $request), (string) file_get_contents($shell));
        $html = preg_replace('#<title>.*?</title>#s', '<title>'.e($meta['title']).'</title>', $html, 1);

        return response($html, $meta['status'])
            ->header('Content-Type', 'text/html; charset=UTF-8')
            // The page shell changes with every deployment and content edit: always revalidate.
            ->header('Cache-Control', 'no-cache');
    }

    private function tags(array $meta, Request $request): string
    {
        $url = rtrim((string) config('app.url'), '/').'/'.ltrim($request->path(), '/');
        $url = rtrim($url, '/') ?: $url;
        $tags = [
            '<meta name="description" content="'.e((string) $meta['description']).'">',
            '<link rel="canonical" href="'.e($meta['canonical'] ?: $url).'">',
            '<meta property="og:type" content="website">',
            '<meta property="og:site_name" content="DIO Solutions">',
            '<meta property="og:title" content="'.e($meta['title']).'">',
            '<meta property="og:description" content="'.e((string) $meta['description']).'">',
            '<meta property="og:url" content="'.e($url).'">',
            '<meta name="twitter:card" content="'.($meta['image'] ? 'summary_large_image' : 'summary').'">',
        ];
        if ($meta['image']) {
            $tags[] = '<meta property="og:image" content="'.e(str_starts_with($meta['image'], 'http') ? $meta['image'] : rtrim((string) config('app.url'), '/').$meta['image']).'">';
        }
        if ($meta['noindex']) {
            $tags[] = '<meta name="robots" content="noindex, nofollow">';
        }

        return implode("\n    ", $tags);
    }
}
