<?php

namespace App\Support\Seo;

use App\Models\HelpArticle;
use App\Models\Industry;
use App\Models\JobPosition;
use App\Models\Media;
use App\Models\Page;
use App\Models\Post;
use App\Models\Product;
use App\Models\Project;
use App\Models\Service;
use App\Models\SiteSetting;
use App\Models\Webinar;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Google / social sharing details for a website address, so search engines and WhatsApp/
 * Facebook previews see the right title, description and image without running JavaScript.
 * Also decides the HTTP status: 404 for addresses that do not exist.
 */
final class PageMeta
{
    /** @return array{status: int, title: string, description: ?string, image: ?string, noindex: bool, canonical: ?string} */
    public static function for(string $path): array
    {
        $path = '/'.trim($path, '/');
        $site = (string) (SiteSetting::where('key', 'company.name')->first()?->value ?: 'DIO Solutions');
        $default = SiteSetting::whereIn('key', ['seo.default_title', 'seo.default_description', 'company.tagline'])->get()->keyBy('key');
        $en = fn (string $k) => is_array($default[$k]?->value ?? null) ? ($default[$k]->value['en'] ?? null) : ($default[$k]?->value ?? null);
        $meta = fn (string $title, ?string $description = null, ?string $image = null, int $status = 200, bool $noindex = false, ?string $canonical = null) => [
            'status' => $status,
            'title' => str_contains($title, $site) ? $title : "{$title} — {$site}",
            'description' => $description ? Str::limit(strip_tags($description), 160) : $en('seo.default_description'),
            'image' => $image,
            'noindex' => $noindex,
            'canonical' => $canonical,
        ];

        // Private areas: never indexed.
        if (preg_match('#^/(admin|portal|booking|quotation|newsletter|invite)(/|$)#', $path)) {
            return $meta(str_starts_with($path, '/portal') ? 'Customer portal' : 'DIO Solutions', null, null, 200, true);
        }

        $static = [
            '/' => [$en('seo.default_title') ?: "{$site} — ".($en('company.tagline') ?: ''), null],
            '/products' => ['Products', 'ERP, POS, payroll, gym management and daily KPI software by DIO Solutions.'],
            '/services' => ['Services', 'On-site requirement analysis, development, staff training and after-sales support.'],
            '/industries' => ['Industries', 'Software for supermarkets, retail shops, gyms and growing companies.'],
            '/contact' => ['Contact us', 'Call, email or message DIO Solutions.'],
            '/request-a-quote' => ['Request a quote', 'Tell us about your business and get a quote.'],
            '/book-a-demo' => ['Book a free demo', 'Pick a time for a free demo — online, by phone or at your business.'],
            '/pricing' => ['Pricing', 'Packages for every size of business.'],
            '/find-your-system' => ['Which system fits my business?', 'Answer a few quick questions and we will suggest the best fit.'],
            '/projects' => ['Projects', null],
            '/insights' => ['Insights', null],
            '/careers' => ['Careers', null],
            '/help' => ['Help centre', 'Step-by-step guides and videos for DIO systems.'],
            '/price-calculator' => ['Price calculator', 'Choose what you need and see a price estimate in a few seconds.'],
            '/savings-calculator' => ['Savings calculator', 'See how many hours and how much money software can save your business.'],
            '/events' => ['Free online workshops', 'Join a free online workshop by DIO Solutions.'],
            '/tutorials' => ['Video tutorials', 'Short videos that show how to use DIO systems.'],
            '/refer-a-friend' => ['Recommend a friend', 'Do you know a business that needs better software? Tell us.'],
            '/agent' => ['Agent mode — talk to our AI agent', 'Ask about DIO systems by voice or by typing, in English or Sinhala.'],
            '/search' => ['Search', null],
        ];
        if (isset($static[$path])) {
            return $meta($static[$path][0], $static[$path][1], null, 200, $path === '/search');
        }

        $types = [
            'products' => [Product::class, 'name', 'summary', 'image'],
            'services' => [Service::class, 'title', 'summary', 'image'],
            'industries' => [Industry::class, 'name', 'summary', 'image'],
            'projects' => [Project::class, 'title', 'summary', 'coverImage'],
            'insights' => [Post::class, 'title', 'excerpt', 'coverImage'],
            'careers' => [JobPosition::class, 'title', 'summary', null],
            'help' => [HelpArticle::class, 'title', 'summary', null],
        ];
        if (preg_match('#^/([a-z]+)/([a-z0-9-]+)$#', $path, $m) && isset($types[$m[1]])) {
            [$model, $titleField, $textField, $imageRel] = $types[$m[1]];
            $item = $model::published()->where('slug', $m[2])->first();
            if ($item) {
                return self::fromModel($item, $meta, $titleField, $textField, $imageRel);
            }
        } elseif (preg_match('#^/([a-z0-9-]+)$#', $path, $m) && $m[1] !== 'home') {
            $page = Page::published()->where('slug', $m[1])->first();
            if ($page) {
                return self::fromModel($page, $meta, 'title', 'excerpt', 'ogImage');
            }
        } elseif (preg_match('#^/events/([a-z0-9-]+)$#', $path, $m)) {
            $event = Webinar::whereIn('status', ['published', 'cancelled'])->where('slug', $m[1])->first();
            if ($event) {
                return $meta((string) $event->title, $event->summary, null, 200, $event->status === 'cancelled');
            }
        } elseif (preg_match('#^/forms/([a-z0-9-]+)$#', $path, $m)) {
            $form = \App\Models\Form::where('slug', $m[1])->where('is_active', true)->first();
            if ($form) {
                return $meta((string) $form->title, $form->intro);
            }
        }

        return $meta('Page not found', null, null, 404, true);
    }

    private static function fromModel(Model $item, callable $meta, string $titleField, string $textField, ?string $imageRel): array
    {
        $media = $item->getAttribute('og_image_id') ? Media::find($item->getAttribute('og_image_id'))
            : ($imageRel && method_exists($item, $imageRel) ? $item->{$imageRel} : null);
        $image = $media instanceof Media ? Storage::disk($media->disk)->url($media->path()) : null;

        return $meta(
            (string) ($item->getAttribute('seo_title') ?: $item->{$titleField}),
            $item->getAttribute('seo_description') ?: $item->{$textField},
            $image,
            200,
            (bool) $item->getAttribute('noindex'),
            $item->getAttribute('canonical_url'),
        );
    }
}
