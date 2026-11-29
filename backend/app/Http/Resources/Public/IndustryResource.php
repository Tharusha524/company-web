<?php

namespace App\Http\Resources\Public;

use App\Models\Industry;
use Illuminate\Http\Request;

/** @property Industry $resource */
class IndustryResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $i = $this->resource;

        $data = [
            'name' => $i->name,
            'slug' => $i->slug,
            'summary' => $i->summary,
            'icon' => $i->icon,
            'image' => $this->media($i, 'image'),
        ];

        if (! $this->detail) {
            // Names of related published products, for small tags on list cards.
            return $data + [
                'product_names' => $i->relationLoaded('products') ? $i->products->pluck('name')->values()->all() : [],
            ];
        }

        return $data + [
            'body' => $i->body,
            'challenges' => $i->challenges ?? [],
            'services' => ServiceResource::collection($i->services),
            'products' => ProductResource::collection($i->products),
            'projects' => ProjectResource::collection($i->projects),
            'seo' => $this->seo((string) $i->name, $i->summary),
        ];
    }
}
