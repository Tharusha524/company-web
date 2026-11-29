<?php

namespace App\Http\Resources\Public;

use App\Models\Project;
use Illuminate\Http\Request;

/** @property Project $resource */
class ProjectResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $p = $this->resource;

        // The real client name is shown only when permission was given.
        $client = $p->show_client_name && $p->relationLoaded('client') && $p->client?->display_permission
            ? $p->client->name
            : $p->client_display_name;

        $data = [
            'title' => $p->title,
            'slug' => $p->slug,
            'client' => $client,
            'summary' => $p->summary,
            'is_featured' => $p->is_featured,
            'category' => $p->relationLoaded('category') && $p->category ? CategoryResource::make($p->category) : null,
            'cover_image' => $this->media($p, 'coverImage'),
            'published_at' => $this->iso($p->published_at),
        ];

        if (! $this->detail) {
            return $data;
        }

        return $data + [
            'challenge' => $p->challenge,
            'objectives' => $p->objectives,
            'solution' => $p->solution,
            'implementation' => $p->implementation,
            'results' => $p->results,
            'technologies' => $p->technologies ?? [],
            'gallery' => $this->gallery($p->images),
            'services' => ServiceResource::collection($p->services),
            'products' => ProductResource::collection($p->products),
            'industries' => IndustryResource::collection($p->industries),
            'seo' => $this->seo((string) $p->title, $p->summary),
        ];
    }
}
