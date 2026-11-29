<?php

namespace App\Http\Resources\Public;

use App\Models\JobPosition;
use Illuminate\Http\Request;

/** @property JobPosition $resource */
class JobPositionResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $j = $this->resource;

        $data = [
            'title' => $j->title,
            'slug' => $j->slug,
            'department' => $j->department,
            'location' => $j->location,
            'employment_type' => $j->employment_type,
            'summary' => $j->summary,
            'closing_date' => $j->closing_date?->toDateString(),
            'published_at' => $this->iso($j->published_at),
        ];

        if (! $this->detail) {
            return $data;
        }

        return $data + [
            'description' => $j->description,
            'requirements' => $j->requirements,
            'seo' => $this->seo((string) $j->title, $j->summary),
        ];
    }
}
