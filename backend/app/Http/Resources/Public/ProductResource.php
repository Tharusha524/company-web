<?php

namespace App\Http\Resources\Public;

use App\Models\Product;
use Illuminate\Http\Request;

/** @property Product $resource */
class ProductResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $p = $this->resource;

        $data = [
            'name' => $p->name,
            'slug' => $p->slug,
            'tagline' => $p->tagline,
            'summary' => $p->summary,
            'icon' => $p->icon,
            'is_featured' => $p->is_featured,
            'category' => $p->relationLoaded('category') && $p->category ? CategoryResource::make($p->category) : null,
            'logo' => $this->media($p, 'logo'),
            'image' => $this->media($p, 'image'),
        ];

        if (! $this->detail) {
            return $data;
        }

        return $data + [
            'body' => $p->body,
            'benefits' => $p->benefits ?? [],
            'features' => $p->features ?? [],
            'faqs' => $p->faqs ?? [],
            'demo_url' => $p->demo_url,
            'video_url' => $p->video_url,
            'docs_url' => $p->docs_url,
            'has_brochure' => $p->brochure_id !== null,
            'plans' => $p->relationLoaded('plans') ? $p->plans->map(fn ($plan) => [
                'name' => $plan->name,
                'price' => $plan->price_label,
                'period' => $plan->period,
                'is_highlighted' => $plan->is_highlighted,
            ])->values() : [],
            'gallery' => $this->gallery($p->images),
            'services' => ServiceResource::collection($p->services),
            'industries' => IndustryResource::collection($p->industries),
            'projects' => ProjectResource::collection($p->projects),
            'seo' => $this->seo((string) $p->name, $p->summary),
        ];
    }
}
