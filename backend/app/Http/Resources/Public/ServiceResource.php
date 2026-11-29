<?php

namespace App\Http\Resources\Public;

use App\Models\Service;
use Illuminate\Http\Request;

/** @property Service $resource */
class ServiceResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $s = $this->resource;

        $data = [
            'title' => $s->title,
            'slug' => $s->slug,
            'summary' => $s->summary,
            'icon' => $s->icon,
            'is_featured' => $s->is_featured,
            'category' => $s->relationLoaded('category') && $s->category ? CategoryResource::make($s->category) : null,
            'image' => $this->media($s, 'image'),
        ];

        if (! $this->detail) {
            return $data;
        }

        return $data + [
            'body' => $s->body,
            'problems' => $s->problems ?? [],
            'deliverables' => $s->deliverables ?? [],
            'technologies' => $s->technologies ?? [],
            'faqs' => $s->faqs ?? [],
            'products' => ProductResource::collection($s->products),
            'projects' => ProjectResource::collection($s->projects),
            'seo' => $this->seo((string) $s->title, $s->summary),
        ];
    }
}
