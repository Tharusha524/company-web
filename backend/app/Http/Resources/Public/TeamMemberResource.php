<?php

namespace App\Http\Resources\Public;

use App\Models\TeamMember;
use Illuminate\Http\Request;

/** @property TeamMember $resource */
class TeamMemberResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $t = $this->resource;

        return [
            'name' => $t->name,
            'role' => $t->role,
            'bio' => $t->bio,
            'is_leadership' => $t->is_leadership,
            'photo' => $this->media($t, 'photo'),
            'social_links' => $t->social_links ?? [],
        ];
    }
}
