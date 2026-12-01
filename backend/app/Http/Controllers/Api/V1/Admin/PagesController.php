<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Admin\ContentTypes;
use App\Http\Controllers\Controller;
use App\Models\Page;
use App\Models\Revision;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Edit CMS pages (Home, About, FAQ, legal pages) as structured sections — no raw page HTML.
 * Each section type has its own validation; rich text is sanitized; links must be safe.
 */
class PagesController extends Controller
{
    public const SECTION_TYPES = ['hero', 'products', 'industries', 'process', 'reasons', 'cards', 'rich_text', 'faq', 'team', 'cta', 'form'];

    public function index(): JsonResponse
    {
        Gate::authorize('pages.manage');

        return response()->json(['data' => Page::orderBy('id')->get()->map(fn (Page $p) => [
            'id' => $p->id,
            'title' => $p->getTranslation('title', 'en'),
            'slug' => $p->slug,
            'status' => $p->status,
            'is_system' => $p->is_system,
            'url' => $p->slug === 'home' ? '/' : '/'.$p->slug,
            'updated_at' => $p->updated_at?->toIso8601String(),
        ])]);
    }

    public function show(int $id): JsonResponse
    {
        Gate::authorize('pages.manage');

        return response()->json(['data' => $this->present(Page::findOrFail($id))]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('pages.manage');
        $page = Page::findOrFail($id);

        $data = $request->validate([
            'title' => ['required', 'array'],
            'title.en' => ['required', 'string', 'max:191'],
            'excerpt' => ['nullable', 'array'],
            'excerpt.en' => ['nullable', 'string', 'max:500'],
            'status' => ['required', Rule::in(['draft', 'review', 'published', 'archived'])],
            'seo_title' => ['nullable', 'array'],
            'seo_title.en' => ['nullable', 'string', 'max:70'],
            'seo_description' => ['nullable', 'array'],
            'seo_description.en' => ['nullable', 'string', 'max:170'],
            'noindex' => ['boolean'],
            'sections' => ['present', 'array', 'max:30'],
            'sections.*.type' => ['required', Rule::in(self::SECTION_TYPES)],
            'sections.*.is_visible' => ['boolean'],
            'sections.*.data' => ['present', 'array'],
        ]);

        $wasPublished = $page->status === 'published';
        if (($data['status'] === 'published' || $wasPublished) && ! $request->user()->can('content.publish')) {
            abort(403, 'You can save drafts, but publishing (or changing published pages) needs publish permission.');
        }

        $sections = [];
        foreach ($data['sections'] as $i => $section) {
            $sections[] = [
                'type' => $section['type'],
                'is_visible' => $section['is_visible'] ?? true,
                'data' => $this->cleanSection($section['type'], $section['data'], "sections.{$i}.data"),
            ];
        }

        DB::transaction(function () use ($page, $data, $sections, $request) {
            Revision::create([
                'revisionable_type' => $page->getMorphClass(),
                'revisionable_id' => $page->id,
                'user_id' => $request->user()->id,
                'data' => ['attributes' => $page->getAttributes(), 'sections' => $page->sections()->get(['type', 'data', 'is_visible', 'sort_order'])->toArray()],
            ]);

            // Sections are written first so the placeholder guard (run when the page saves) checks the NEW content.
            // Sinhala/Tamil wording is kept for sections that keep their type and position.
            $old = $page->sections()->orderBy('sort_order')->get(['type', 'translations'])->values();
            $page->sections()->delete();
            foreach ($sections as $i => $section) {
                $previous = $old[$i] ?? null;
                $page->sections()->create($section + [
                    'sort_order' => $i + 1,
                    'translations' => $previous && $previous->type === $section['type'] ? $previous->translations : null,
                ]);
            }

            foreach (['title', 'excerpt', 'seo_title', 'seo_description'] as $field) {
                $value = $data[$field]['en'] ?? null;
                $value ? $page->setTranslation($field, 'en', $value) : $page->forgetTranslation($field, 'en');
            }
            $page->status = $data['status'];
            $page->noindex = $data['noindex'] ?? false;
            if ($data['status'] === 'published' && ! $page->published_at) {
                $page->published_at = now();
            }
            $page->updated_by = $request->user()->id;
            $page->save();
        });

        ActivityLogger::log($page->status === 'published' && ! $wasPublished ? 'content_published' : 'content_updated', $page, "Page: updated “{$page->getTranslation('title', 'en')}”");

        return response()->json(['data' => $this->present($page->fresh())]);
    }

    /**
     * Validates and cleans one section's data according to its type.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function cleanSection(string $type, array $data, string $path): array
    {
        $str = fn (string $key, int $max) => isset($data[$key]) && is_string($data[$key]) ? mb_substr(trim(strip_tags($data[$key])), 0, $max) : null;
        $out = array_filter(['eyebrow' => $str('eyebrow', 80), 'title' => $str('title', 191)], fn ($v) => $v !== null && $v !== '');

        $cta = function (string $key) use ($data, $path): ?array {
            $c = $data[$key] ?? null;
            if (! is_array($c) || (empty($c['label']) && empty($c['url']))) {
                return null;
            }
            $url = (string) ($c['url'] ?? '');
            $safe = (str_starts_with($url, '/') && ! str_starts_with($url, '//')) || preg_match('~^https?://~i', $url);
            if (! $safe || empty($c['label'])) {
                throw ValidationException::withMessages(["{$path}.{$key}" => 'Buttons need a label and a link starting with / or https://']);
            }

            return ['label' => mb_substr(strip_tags((string) $c['label']), 0, 60), 'url' => mb_substr($url, 0, 500)];
        };

        $items = function (array $fields, int $maxItems = 12) use ($data): array {
            $list = [];
            foreach (array_slice((array) ($data['items'] ?? []), 0, $maxItems) as $item) {
                if (! is_array($item)) {
                    continue;
                }
                $row = [];
                foreach ($fields as $field => $max) {
                    $v = $item[$field] ?? null;
                    if ($field === 'icon') {
                        $row['icon'] = in_array($v, ContentTypes::ICONS, true) ? $v : null;
                    } elseif (is_string($v) && trim($v) !== '') {
                        $row[$field] = mb_substr(trim(strip_tags($v)), 0, $max);
                    }
                }
                if (! empty($row['title']) || ! empty($row['question'])) {
                    $list[] = $row;
                }
            }

            return $list;
        };

        return $out + match ($type) {
            'hero' => array_filter([
                'headline_start' => $str('headline_start', 120),
                'headline_highlight' => $str('headline_highlight', 120),
                'text' => $str('text', 400),
                'primary_cta' => $cta('primary_cta'),
                'secondary_cta' => $cta('secondary_cta'),
            ]),
            'rich_text' => ['html' => clean((string) ($data['html'] ?? ''), 'cms')],
            'cards', 'reasons' => ['items' => $items(['icon' => 0, 'title' => 120, 'text' => 400])],
            'faq' => ['items' => $items(['question' => 300, 'answer' => 3000], 40)],
            'cta' => array_filter(['text' => $str('text', 300), 'button' => $cta('button')]),
            // A form from Admin → Forms, shown inside the page.
            'form' => ['form' => isset($data['form']) && is_string($data['form']) && preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $data['form']) ? $data['form'] : null],
            default => [], // products, industries, process, team: only eyebrow/title; content comes from the database
        };
    }

    /** @return array<string, mixed> */
    private function present(Page $page): array
    {
        return [
            'id' => $page->id,
            'slug' => $page->slug,
            'template' => $page->template,
            'is_system' => $page->is_system,
            'title' => (object) $page->getTranslations('title'),
            'excerpt' => (object) $page->getTranslations('excerpt'),
            'seo_title' => (object) $page->getTranslations('seo_title'),
            'seo_description' => (object) $page->getTranslations('seo_description'),
            'noindex' => (bool) $page->noindex,
            'status' => $page->status,
            'url' => $page->slug === 'home' ? '/' : '/'.$page->slug,
            'sections' => $page->sections()->get()->map(fn ($s) => ['type' => $s->type, 'is_visible' => $s->is_visible, 'data' => (object) ($s->data ?? [])])->values(),
            'updated_at' => $page->updated_at?->toIso8601String(),
        ];
    }
}
