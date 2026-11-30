<?php

namespace App\Http\Resources\Public;

use App\Models\Page;
use App\Models\PageSection;
use Illuminate\Http\Request;

/** @property Page $resource */
class PageResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $p = $this->resource;

        return [
            'title' => $p->title,
            'slug' => $p->slug,
            'template' => $p->template,
            'excerpt' => $p->excerpt,
            'featured_image' => $this->media($p, 'featuredImage'),
            'sections' => $p->sections->map(fn (PageSection $s) => ['type' => $s->type, 'data' => $this->safeData($s)])->values(),
            'updated_at' => $this->iso($p->updated_at),
            'seo' => $this->seo((string) $p->title, $p->excerpt),
        ];
    }

    /**
     * Rich text is sanitized when saved in the admin panel; it is sanitized again here
     * (defence in depth) so no unsafe HTML can ever reach a visitor's browser.
     *
     * @return array<string, mixed>
     */
    private function safeData(PageSection $section): array
    {
        $data = $section->data ?? [];
        foreach ((array) (($section->translations ?? [])[app()->getLocale()] ?? []) as $path => $text) {
            if (is_string($text) && $text !== '' && is_string(data_get($data, $path))) {
                data_set($data, $path, $text);
            }
        }

        if ($section->type === 'rich_text' && isset($data['html']) && is_string($data['html'])) {
            $data['html'] = clean($data['html'], 'cms');
        }

        return $data;
    }
}
