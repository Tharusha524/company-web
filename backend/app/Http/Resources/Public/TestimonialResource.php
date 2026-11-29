<?php

namespace App\Http\Resources\Public;

use App\Models\Testimonial;
use Illuminate\Http\Request;

/** @property Testimonial $resource */
class TestimonialResource extends PublicResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $t = $this->resource;

        return [
            'quote' => $t->quote,
            'author_name' => $t->author_name,
            'author_title' => $t->author_title,
            'company_name' => $t->company_name,
            'photo' => $this->media($t, 'photo'),
        ];
    }
}
