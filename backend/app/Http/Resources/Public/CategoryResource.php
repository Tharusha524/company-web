<?php

namespace App\Http\Resources\Public;

use Illuminate\Http\Request;

/** Service, product, project and post categories, and tags. */
class CategoryResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'name' => $this->resource->name,
            'slug' => $this->resource->slug,
        ];
    }
}
