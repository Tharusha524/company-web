<?php

namespace App\Http\Resources\Public;

use App\Models\MenuItem;
use Illuminate\Http\Request;

/** @property MenuItem $resource */
class MenuItemResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $m = $this->resource;

        return [
            'label' => $m->label,
            'url' => $m->url,
            'open_in_new_tab' => $m->open_in_new_tab,
            'children' => $m->relationLoaded('children')
                ? MenuItemResource::collection($m->children->where('is_visible', true)->values())
                : [],
        ];
    }
}
