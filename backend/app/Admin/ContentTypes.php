<?php

namespace App\Admin;

use App\Models\HelpArticle;
use App\Models\Industry;
use App\Models\JobPosition;
use App\Models\Post;
use App\Models\Product;
use App\Models\Project;
use App\Models\Service;
use App\Models\Tag;
use Illuminate\Validation\Rule;

/** Registry of content types editable through /api/v1/admin/content/{type}. */
final class ContentTypes
{
    public const SLUG_RULE = 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/';

    /** Icon names the website knows how to render (see frontend/src/components/ui/icons.ts). */
    public const ICONS = ['Building2', 'ChartLine', 'Code', 'Dumbbell', 'GraduationCap', 'Headset', 'Layers', 'LifeBuoy',
        'MapPin', 'ShieldCheck', 'ShoppingCart', 'Smartphone', 'Sparkles', 'Store', 'Users', 'Wallet', 'Workflow'];

    public static function get(string $key): ?ContentType
    {
        return self::all()[$key] ?? null;
    }

    /** @return array<string, ContentType> */
    public static function all(): array
    {
        $media = ['nullable', 'integer', 'exists:media,id'];
        $url = ['nullable', 'string', 'url:http,https', 'max:500'];
        $icon = ['nullable', 'string', Rule::in(self::ICONS)];
        $text = fn (int $max) => ['nullable', 'string', "max:{$max}"];
        $list = ['nullable', 'array', 'max:30'];
        $seo = [
            'seo_title' => $text(70),
            'seo_description' => $text(170),
        ];
        $seoPlain = [
            'og_image_id' => $media,
            'canonical_url' => $url,
            'noindex' => ['boolean'],
        ];
        $publication = [
            // "review" = waiting for approval by someone with publish permission.
            'status' => ['required', Rule::in(['draft', 'review', 'published', 'archived'])],
            'published_at' => ['nullable', 'date'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:100000'],
        ];

        return [
            'products' => new ContentType(
                key: 'products', label: 'Products', model: Product::class, permission: 'products.manage',
                titleField: 'name', publicPath: '/products',
                rules: $publication + $seoPlain + [
                    'icon' => $icon, 'logo_id' => $media, 'image_id' => $media,
                    // A PDF from the media library, downloadable after leaving contact details.
                    'brochure_id' => ['nullable', 'integer', Rule::exists('media', 'id')->where('mime_type', 'application/pdf')],
                    'product_category_id' => ['nullable', 'integer', 'exists:product_categories,id'],
                    'demo_url' => $url, 'video_url' => $url, 'docs_url' => $url,
                    'is_featured' => ['boolean'],
                ],
                translatable: $seo + [
                    'name' => ['required', 'string', 'max:191'],
                    'tagline' => $text(191),
                    'summary' => $text(500),
                    'body' => $text(100000),
                    'benefits' => $list,
                    'features' => $list,
                    'faqs' => $list,
                ],
                rich: ['body'],
                relations: ['services' => Service::class, 'industries' => Industry::class, 'projects' => Project::class],
                with: ['logo', 'image', 'brochure'],
            ),
            'services' => new ContentType(
                key: 'services', label: 'Services', model: Service::class, permission: 'services.manage',
                titleField: 'title', publicPath: '/services',
                rules: $publication + $seoPlain + [
                    'icon' => $icon, 'image_id' => $media, 'is_featured' => ['boolean'],
                    'service_category_id' => ['nullable', 'integer', 'exists:service_categories,id'],
                    'technologies' => $list,
                ],
                translatable: $seo + [
                    'title' => ['required', 'string', 'max:191'],
                    'summary' => $text(500),
                    'body' => $text(100000),
                    'problems' => $list,
                    'deliverables' => $list,
                    'faqs' => $list,
                ],
                rich: ['body'],
                relations: ['products' => Product::class, 'industries' => Industry::class, 'projects' => Project::class],
                with: ['image'],
            ),
            'industries' => new ContentType(
                key: 'industries', label: 'Industries', model: Industry::class, permission: 'industries.manage',
                titleField: 'name', publicPath: '/industries',
                rules: $publication + $seoPlain + ['icon' => $icon, 'image_id' => $media],
                translatable: $seo + [
                    'name' => ['required', 'string', 'max:191'],
                    'summary' => $text(500),
                    'body' => $text(100000),
                    'challenges' => $list,
                ],
                rich: ['body'],
                relations: ['products' => Product::class, 'services' => Service::class, 'projects' => Project::class],
                with: ['image'],
            ),
            'projects' => new ContentType(
                key: 'projects', label: 'Projects', model: Project::class, permission: 'projects.manage',
                titleField: 'title', publicPath: '/projects',
                rules: $publication + $seoPlain + [
                    'cover_image_id' => $media, 'is_featured' => ['boolean'],
                    'project_category_id' => ['nullable', 'integer', 'exists:project_categories,id'],
                    'client_id' => ['nullable', 'integer', 'exists:clients,id'],
                    'show_client_name' => ['boolean'],
                    'technologies' => $list,
                ],
                translatable: $seo + [
                    'title' => ['required', 'string', 'max:191'],
                    'client_display_name' => $text(191),
                    'summary' => $text(500),
                    'challenge' => $text(10000),
                    'objectives' => $text(10000),
                    'solution' => $text(10000),
                    'implementation' => $text(10000),
                    'results' => $text(10000),
                ],
                relations: ['products' => Product::class, 'services' => Service::class, 'industries' => Industry::class],
                with: ['coverImage'],
            ),
            'help' => new ContentType(
                key: 'help', label: 'Help articles', model: HelpArticle::class, permission: 'help.manage',
                titleField: 'title', publicPath: '/help',
                rules: $publication + $seoPlain + [
                    'product_id' => ['nullable', 'integer', 'exists:products,id'],
                    'video_url' => $url,
                    'is_featured' => ['boolean'],
                ],
                translatable: $seo + [
                    'title' => ['required', 'string', 'max:191'],
                    'summary' => $text(500),
                    'body' => $text(200000),
                ],
                rich: ['body'],
                relations: [],
                with: ['product:id,name'],
            ),
            'posts' => new ContentType(
                key: 'posts', label: 'Insights', model: Post::class, permission: 'posts.manage',
                titleField: 'title', publicPath: '/insights',
                rules: $publication + $seoPlain + [
                    'cover_image_id' => $media, 'is_featured' => ['boolean'],
                    'post_category_id' => ['nullable', 'integer', 'exists:post_categories,id'],
                    'author_id' => ['nullable', 'integer', 'exists:users,id'],
                    'reading_minutes' => ['nullable', 'integer', 'min:1', 'max:120'],
                ],
                translatable: $seo + [
                    'title' => ['required', 'string', 'max:191'],
                    'excerpt' => $text(500),
                    'body' => $text(200000),
                ],
                rich: ['body'],
                relations: ['tags' => Tag::class],
                with: ['coverImage', 'author:id,name'],
            ),
            'jobs' => new ContentType(
                key: 'jobs', label: 'Job positions', model: JobPosition::class, permission: 'careers.manage',
                titleField: 'title', publicPath: '/careers',
                rules: $publication + $seoPlain + [
                    'department' => $text(100),
                    'location' => $text(150),
                    'employment_type' => ['required', Rule::in(['full_time', 'part_time', 'contract', 'internship'])],
                    'closing_date' => ['nullable', 'date'],
                ],
                translatable: $seo + [
                    'title' => ['required', 'string', 'max:191'],
                    'summary' => $text(500),
                    'description' => $text(20000),
                    'requirements' => $text(20000),
                ],
            ),
        ];
    }
}
