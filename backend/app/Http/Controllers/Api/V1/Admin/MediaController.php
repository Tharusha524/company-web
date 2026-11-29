<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Media;
use App\Services\Media\MediaReferences;
use App\Services\Media\MediaUploader;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class MediaController extends Controller
{
    public function __construct(private readonly MediaUploader $uploader) {}

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('media.manage');

        $f = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'folder' => ['nullable', 'string', 'max:100'],
            'type' => ['nullable', 'in:image,document'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $media = Media::query()
            ->when($f['search'] ?? null, fn ($q, $s) => $q->where('original_name', 'like', '%'.addcslashes($s, '%_\\').'%'))
            ->when($f['folder'] ?? null, fn ($q, $folder) => $q->where('folder', $folder))
            ->when(($f['type'] ?? null) === 'image', fn ($q) => $q->where('mime_type', 'like', 'image/%'))
            ->when(($f['type'] ?? null) === 'document', fn ($q) => $q->where('mime_type', 'not like', 'image/%'))
            ->latest()
            ->paginate($f['per_page'] ?? 40);

        return response()->json([
            'data' => $media->getCollection()->map(fn (Media $m) => $this->present($m)),
            'meta' => ['current_page' => $media->currentPage(), 'last_page' => $media->lastPage(), 'total' => $media->total()],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('media.manage');

        $request->validate([
            // 10 MB; extension and browser MIME are checked here, the real content type in MediaUploader.
            'file' => ['required', 'file', 'max:10240', 'extensions:jpg,jpeg,png,webp,pdf', 'mimetypes:image/jpeg,image/png,image/webp,application/pdf'],
            'folder' => ['nullable', 'string', 'max:100'],
        ]);

        try {
            $media = $this->uploader->store($request->file('file'), $request->user()->id, $request->input('folder'));
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => ['file' => [$e->getMessage()]]], 422);
        }

        ActivityLogger::log('media_uploaded', $media, "Uploaded {$media->original_name}");

        return response()->json(['data' => $this->present($media)], 201);
    }

    public function update(Request $request, Media $media): JsonResponse
    {
        Gate::authorize('media.manage');

        $data = $request->validate([
            'alt' => ['nullable', 'array'],
            'alt.*' => ['nullable', 'string', 'max:255'],
            'caption' => ['nullable', 'array'],
            'caption.*' => ['nullable', 'string', 'max:500'],
            'focal_x' => ['nullable', 'numeric', 'between:0,1'],
            'focal_y' => ['nullable', 'numeric', 'between:0,1'],
            'folder' => ['nullable', 'string', 'max:100'],
        ]);

        $media->update($data);

        return response()->json(['data' => $this->present($media->fresh())]);
    }

    public function destroy(Media $media): JsonResponse
    {
        Gate::authorize('media.manage');

        $usages = MediaReferences::find($media->id);
        if ($usages !== []) {
            return response()->json([
                'message' => 'This file is still in use. Remove it from the content first.',
                'usages' => $usages,
            ], 409);
        }

        $name = $media->original_name;
        $this->uploader->delete($media);
        ActivityLogger::log('media_deleted', null, "Deleted {$name}", ['media_id' => $media->id]);

        return response()->json(null, 204);
    }

    /** @return array<string, mixed> */
    private function present(Media $m): array
    {
        $disk = Storage::disk($m->disk);

        return [
            'id' => $m->id,
            'url' => $disk->url($m->path()),
            'original_name' => $m->original_name,
            'mime_type' => $m->mime_type,
            'size' => $m->size,
            'width' => $m->width,
            'height' => $m->height,
            'alt' => $m->getTranslations('alt'),
            'caption' => $m->getTranslations('caption'),
            'focal_x' => (float) $m->focal_x,
            'focal_y' => (float) $m->focal_y,
            'folder' => $m->folder,
            'variants' => collect($m->variants ?? [])->map(fn ($v) => ['url' => $disk->url($v['path']), 'width' => $v['width']])->values(),
            'created_at' => $m->created_at?->toIso8601String(),
        ];
    }
}
