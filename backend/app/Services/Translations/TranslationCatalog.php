<?php

namespace App\Services\Translations;

use App\Admin\ContentTypes;
use App\Models\MenuItem;
use App\Models\Page;
use App\Models\PageSection;
use App\Models\Plan;
use App\Models\PostCategory;
use App\Models\ProductCategory;
use App\Models\ProjectCategory;
use App\Models\ServiceCategory;
use App\Models\SiteSetting;
use App\Models\TeamMember;
use App\Models\Testimonial;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Arr;

/**
 * Every piece of website wording that can be translated into Sinhala or Tamil, as a flat
 * list of entries {key, label, en, value}. English is always the source; anything not
 * translated falls back to English on the website.
 *
 * Keys:  c|type|id|field|path   content (products, services…)
 *        p|id|field             page title / intro
 *        s|sectionId|path       page section text
 *        m|menuItemId           menu label
 *        l|collection|id|field|path  team, testimonials, pricing plans, categories
 *        g|settingKey           translatable setting (tagline, address…)
 *        q|path                 product finder quiz
 */
final class TranslationCatalog
{
    public const LOCALES = ['si', 'ta'];

    public const AREAS = [
        'products' => 'Products', 'services' => 'Services', 'industries' => 'Industries', 'projects' => 'Projects',
        'posts' => 'Insights', 'jobs' => 'Job positions', 'help' => 'Help centre', 'pages' => 'Pages', 'menus' => 'Menus',
        'lists' => 'Team, testimonials, prices & categories', 'settings' => 'Company settings & quiz',
    ];

    /** Keys inside lists/sections that are not wording. */
    private const SKIP = ['icon', 'url', 'href', 'slug', 'image', 'image_id', 'media_id', 'type', 'variant', 'style', 'id', 'product', 'products', 'link'];

    private const COLLECTIONS = [
        'team' => [TeamMember::class, ['role', 'bio'], 'name'],
        'testimonials' => [Testimonial::class, ['author_title', 'quote'], 'author_name'],
        'plans' => [Plan::class, ['name', 'price_label', 'description', 'features'], 'name'],
        'product-categories' => [ProductCategory::class, ['name'], 'name'],
        'service-categories' => [ServiceCategory::class, ['name'], 'name'],
        'project-categories' => [ProjectCategory::class, ['name'], 'name'],
        'post-categories' => [PostCategory::class, ['name'], 'name'],
    ];

    private const SETTINGS = [
        'company.tagline' => 'Company tagline', 'contact.address' => 'Address', 'seo.default_title' => 'Default page title (Google)',
        'seo.default_description' => 'Default description (Google)', 'whatsapp.message' => 'WhatsApp starting message',
        'emails.reply_message' => 'Auto-reply to messages', 'emails.reply_application' => 'Auto-reply to job applications',
    ];

    /** @return array<int, array{key: string, group: string, label: string, en: string, value: string, kind: string}> */
    public static function entries(string $area, string $locale): array
    {
        $out = [];
        $add = function (string $key, string $group, string $label, mixed $en, mixed $value, string $kind = 'text') use (&$out) {
            if (! is_string($en) || trim($en) === '') {
                return;
            }
            $value = is_string($value) && $value !== $en ? $value : '';
            $out[] = ['key' => $key, 'group' => $group, 'label' => $label, 'en' => $en, 'value' => $value, 'kind' => $kind === 'text' && mb_strlen($en) > 90 ? 'long' : $kind];
        };

        if ($ct = ContentTypes::get($area)) {
            foreach ($ct->model::query()->orderBy('sort_order')->orderBy('id')->get() as $m) {
                $group = (string) $m->getTranslation($ct->titleField, 'en', false);
                foreach (array_keys($ct->translatable) as $field) {
                    self::walk($m->getTranslation($field, 'en', false), $m->getTranslation($field, $locale, false), '', function ($path, $en, $value) use ($add, $area, $m, $field, $group, $ct) {
                        $add("c|{$area}|{$m->id}|{$field}|{$path}", $group, self::label($field, $path), $en, $value, in_array($field, $ct->rich, true) ? 'html' : 'text');
                    });
                }
            }
        } elseif ($area === 'pages') {
            foreach (Page::with(['sections' => fn ($q) => $q->orderBy('sort_order')])->orderBy('id')->get() as $page) {
                $group = (string) $page->getTranslation('title', 'en', false);
                foreach (['title', 'excerpt', 'seo_title', 'seo_description'] as $field) {
                    $add("p|{$page->id}|{$field}", $group, self::label($field, ''), $page->getTranslation($field, 'en', false), $page->getTranslation($field, $locale, false));
                }
                foreach ($page->sections as $i => $section) {
                    $tr = (array) (($section->translations ?? [])[$locale] ?? []);
                    self::walk($section->data ?? [], null, '', function ($path, $en) use ($add, $section, $group, $i, $tr) {
                        $add("s|{$section->id}|{$path}", $group, 'Section '.($i + 1).' — '.self::label('', $path), $en, $tr[$path] ?? '', $path === 'html' || str_ends_with($path, '.html') ? 'html' : 'text');
                    });
                }
            }
        } elseif ($area === 'menus') {
            foreach (MenuItem::with('menu')->orderBy('menu_id')->orderBy('sort_order')->get() as $item) {
                $add("m|{$item->id}", (string) ($item->menu?->name ?? 'Menu'), 'Menu item', $item->getTranslation('label', 'en', false), $item->getTranslation('label', $locale, false));
            }
        } elseif ($area === 'lists') {
            foreach (self::COLLECTIONS as $type => [$model, $fields, $titleField]) {
                foreach ($model::query()->orderBy('id')->get() as $m) {
                    $title = $m->getAttribute($titleField);
                    $group = ucfirst(str_replace('-', ' ', $type)).': '.(is_array($title) ? ($title['en'] ?? '') : (in_array($titleField, $fields, true) ? $m->getTranslation($titleField, 'en', false) : $title));
                    foreach ($fields as $field) {
                        $add("l|{$type}|{$m->id}|{$field}", $group, self::label($field, ''), $m->getTranslation($field, 'en', false), $m->getTranslation($field, $locale, false), $field === 'features' ? 'long' : 'text');
                    }
                }
            }
        } elseif ($area === 'settings') {
            $settings = SiteSetting::whereIn('key', [...array_keys(self::SETTINGS), 'quiz.questions'])->get()->keyBy('key');
            foreach (self::SETTINGS as $key => $label) {
                $v = (array) ($settings[$key]?->value ?? []);
                $add("g|{$key}", 'Company settings', $label, $v['en'] ?? null, $v[$locale] ?? null);
            }
            $quiz = (array) ($settings['quiz.questions']?->value ?? []);
            self::walk($quiz['en'] ?? [], $quiz[$locale] ?? null, '', function ($path, $en, $value) use ($add) {
                $add("q|{$path}", 'Product finder quiz', str_contains($path, 'answers') ? 'Answer' : 'Question', $en, $value);
            });
        }

        return $out;
    }

    /** Saves translated strings (empty = remove the translation, so English shows). */
    public static function save(string $locale, array $values): int
    {
        $count = 0;
        $content = [];
        foreach ($values as $key => $value) {
            $value = is_string($value) ? trim($value) : '';
            $parts = explode('|', (string) $key);
            switch ($parts[0]) {
                case 'c':
                    [, $type, $id, $field, $path] = array_pad($parts, 5, '');
                    $content["{$type}|{$id}"][$field][$path] = $value;
                    break;
                case 'p':
                    [, $id, $field] = array_pad($parts, 3, '');
                    if (in_array($field, ['title', 'excerpt', 'seo_title', 'seo_description'], true) && ($page = Page::find($id))) {
                        self::setPlain($page, $field, $locale, strip_tags($value));
                        $page->save();
                        $count++;
                    }
                    break;
                case 's':
                    [, $id, $path] = array_pad($parts, 3, '');
                    if (($section = PageSection::find($id)) && is_string(data_get($section->data, $path))) {
                        $tr = (array) ($section->translations ?? []);
                        $map = (array) ($tr[$locale] ?? []);
                        $clean = str_ends_with($path, 'html') ? clean($value, 'cms') : strip_tags($value);
                        $clean === '' ? Arr::forget($map, [$path]) : $map[$path] = $clean;
                        $tr[$locale] = $map;
                        $section->translations = $tr;
                        $section->save();
                        $section->page?->touch();
                        $count++;
                    }
                    break;
                case 'm':
                    if ($item = MenuItem::find($parts[1] ?? 0)) {
                        self::setPlain($item, 'label', $locale, strip_tags($value));
                        $item->save();
                        $count++;
                    }
                    break;
                case 'l':
                    [, $type, $id, $field] = array_pad($parts, 4, '');
                    $cfg = self::COLLECTIONS[$type] ?? null;
                    if ($cfg && in_array($field, $cfg[1], true) && ($m = $cfg[0]::find($id))) {
                        self::setPlain($m, $field, $locale, strip_tags($value));
                        $m->save();
                        $count++;
                    }
                    break;
                case 'g':
                    if (isset(self::SETTINGS[$parts[1] ?? '']) && ($s = SiteSetting::where('key', $parts[1])->first())) {
                        $v = (array) $s->value;
                        $value === '' ? Arr::forget($v, $locale) : $v[$locale] = strip_tags($value);
                        $s->value = $v;
                        $s->save();
                        $count++;
                    }
                    break;
                case 'q':
                    $content['quiz'][$parts[1] ?? ''] = $value;
                    break;
            }
        }

        foreach ($content as $target => $fields) {
            if ($target === 'quiz') {
                $s = SiteSetting::where('key', 'quiz.questions')->first();
                if ($s) {
                    $v = (array) $s->value;
                    $v[$locale] = self::merge($v['en'] ?? [], $v[$locale] ?? null, $fields, false);
                    $s->value = $v;
                    $s->save();
                    $count += count($fields);
                }

                continue;
            }
            [$type, $id] = explode('|', $target);
            $ct = ContentTypes::get($type);
            $model = $ct ? $ct->model::find($id) : null;
            if (! $model) {
                continue;
            }
            foreach ($fields as $field => $paths) {
                if (! array_key_exists($field, $ct->translatable)) {
                    continue;
                }
                $rich = in_array($field, $ct->rich, true);
                $merged = self::merge($model->getTranslation($field, 'en', false), $model->getTranslation($field, $locale, false), $paths, $rich);
                $merged === null || $merged === '' ? $model->forgetTranslation($field, $locale) : $model->setTranslation($field, $locale, $merged);
                $count += count($paths);
            }
            $model->save();
        }

        return $count;
    }

    /* ---------------------------------------------------------------- */

    /** Calls $fn(path, englishText, translatedText) for every text inside a value (string or nested list). */
    private static function walk(mixed $en, mixed $tr, string $path, callable $fn): void
    {
        if (is_string($en)) {
            $fn($path, $en, is_string($tr) ? $tr : null);

            return;
        }
        if (! is_array($en)) {
            return;
        }
        foreach ($en as $k => $v) {
            if (is_string($k) && in_array($k, self::SKIP, true)) {
                continue;
            }
            self::walk($v, is_array($tr) ? ($tr[$k] ?? null) : null, $path === '' ? (string) $k : "{$path}.{$k}", $fn);
        }
    }

    /**
     * A translated version of a field: English structure, with translated texts where given.
     *
     * @param  array<string, string>  $paths
     */
    private static function merge(mixed $en, mixed $current, array $paths, bool $rich): mixed
    {
        if (is_string($en) || $en === null) {
            $value = $paths[''] ?? '';

            return $value === '' ? null : ($rich ? clean($value, 'cms') : strip_tags($value));
        }
        // Lists: start from the existing translation (or English) and replace the given texts.
        $result = is_array($current) && count($current) === count($en) ? $current : $en;
        foreach ($paths as $path => $value) {
            if ($path === '' || ! is_string(data_get($en, $path))) {
                continue;
            }
            data_set($result, $path, $value === '' ? data_get($en, $path) : strip_tags($value));
        }

        return $result == $en ? null : $result;
    }

    private static function setPlain(Model $model, string $field, string $locale, string $value): void
    {
        $value === '' ? $model->forgetTranslation($field, $locale) : $model->setTranslation($field, $locale, $value);
    }

    private static function label(string $field, string $path): string
    {
        $names = [
            'name' => 'Name', 'title' => 'Title', 'tagline' => 'Tagline', 'summary' => 'Summary', 'body' => 'Main text',
            'excerpt' => 'Intro', 'seo_title' => 'Google title', 'seo_description' => 'Google description', 'benefits' => 'Benefit',
            'features' => 'Feature', 'faqs' => 'FAQ', 'problems' => 'Problem', 'deliverables' => 'Deliverable', 'challenges' => 'Challenge',
            'requirements' => 'Requirement', 'description' => 'Description', 'role' => 'Job title', 'bio' => 'Biography',
            'author_title' => 'Author’s job title', 'quote' => 'Quote', 'price_label' => 'Price', 'client_display_name' => 'Client name',
        ];
        $base = $names[$field] ?? ucfirst(str_replace('_', ' ', $field));
        if ($path === '') {
            return $base;
        }
        $bits = explode('.', $path);
        $leaf = end($bits);
        $index = collect($bits)->first(fn ($b) => ctype_digit($b));

        return trim(($field ? $base : '').' '.($index !== null ? '#'.((int) $index + 1).' ' : '').(ctype_digit($leaf) ? '' : str_replace('_', ' ', $leaf)));
    }
}
