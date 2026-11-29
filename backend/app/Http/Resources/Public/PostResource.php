<?php

namespace App\Http\Resources\Public;

use App\Models\Post;
use Illuminate\Http\Request;

/** @property Post $resource */
class PostResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $p = $this->resource;

        $data = [
            'title' => $p->title,
            'slug' => $p->slug,
            'excerpt' => $p->excerpt,
            'reading_minutes' => $p->reading_minutes,
            'is_featured' => $p->is_featured,
            'published_at' => $this->iso($p->published_at),
            // Author name only — never email or other account details.
            'author' => $p->relationLoaded('author') && $p->author ? ['name' => $p->author->name] : null,
            'category' => $p->relationLoaded('category') && $p->category ? CategoryResource::make($p->category) : null,
            'tags' => $p->relationLoaded('tags') ? CategoryResource::collection($p->tags) : [],
            'cover_image' => $this->media($p, 'coverImage'),
        ];

        if (! $this->detail) {
            return $data;
        }

        return $data + [
            'body' => $p->body, // sanitized on save
            'updated_at' => $this->iso($p->updated_at),
            'seo' => $this->seo((string) $p->title, $p->excerpt),
        ];
    }
}
