<?php

namespace App\Http\Resources\Public;

use App\Models\Client;
use Illuminate\Http\Request;

/** @property Client $resource */
class ClientResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $c = $this->resource;

        return [
            'name' => $c->name,
            'website_url' => $c->website_url,
            'logo' => $this->media($c, 'logo'),
        ];
    }
}
