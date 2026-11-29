<?php

namespace App\Http\Resources\Public;

use App\Models\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Storage;

/** @mixin Media */
class MediaResource extends JsonResource
{
    public static $wrap = null;

    /** @return array<string, mixed>|null */
    public function toArray(Request $request): ?array
    {
        // Only files on the intentionally public disk are ever exposed.
        if ($this->disk !== 'public') {
            return null;
        }

        $disk = Storage::disk('public');

        return [
            'url' => $disk->url($this->path()),
            'alt' => $this->alt ?? '',
            'caption' => $this->caption,
            'width' => $this->width,
            'height' => $this->height,
            'focal' => ['x' => (float) $this->focal_x, 'y' => (float) $this->focal_y],
            'variants' => collect($this->variants ?? [])
                ->map(fn (array $v) => ['url' => $disk->url($v['path']), 'width' => $v['width'] ?? null, 'format' => $v['format'] ?? null])
                ->values(),
        ];
    }
}
