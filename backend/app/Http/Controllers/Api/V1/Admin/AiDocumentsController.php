<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AiDocument;
use App\Services\Ai\AiClient;
use App\Services\Ai\CompanyDocuments;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

/** Private PDFs the AI assistant reads to answer customers. Never shown to visitors. */
class AiDocumentsController extends Controller
{
    public function __construct(private CompanyDocuments $documents) {}

    public function index(AiClient $ai): JsonResponse
    {
        Gate::authorize('ai_documents.manage');

        return response()->json([
            'data' => AiDocument::with('uploader:id,name')->latest('id')->get()->map(fn (AiDocument $d) => $this->present($d)),
            'meta' => ['ai' => $ai->isConfigured()],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('ai_documents.manage');
        $data = $request->validate([
            'file' => ['required', 'file', 'mimes:pdf', 'mimetypes:application/pdf', 'max:20480'],
            'title' => ['nullable', 'string', 'max:191'],
        ], ['file.max' => 'The PDF must be 20 MB or smaller.', 'file.mimes' => 'Please choose a PDF file.', 'file.mimetypes' => 'Please choose a PDF file.']);

        $file = $data['file'];
        $title = trim(strip_tags((string) ($data['title'] ?? ''))) ?: Str::limit(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME), 180, '');
        $doc = $this->documents->store($file, $title, $request->user()->id);
        ActivityLogger::log('ai_document_uploaded', $doc, "AI document \"{$doc->title}\" uploaded");

        return response()->json(['data' => $this->present($doc->load('uploader:id,name'))], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('ai_documents.manage');
        $doc = AiDocument::findOrFail($id);
        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:191'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        if (isset($data['title'])) {
            $data['title'] = trim(strip_tags($data['title']));
        }
        $doc->update($data);
        if (array_key_exists('is_active', $data)) {
            ActivityLogger::log('ai_document_updated', $doc, "AI document \"{$doc->title}\" ".($doc->is_active ? 'switched on' : 'switched off'));
        }

        return response()->json(['data' => $this->present($doc->load('uploader:id,name'))]);
    }

    public function destroy(int $id): JsonResponse
    {
        Gate::authorize('ai_documents.manage');
        $doc = AiDocument::findOrFail($id);
        ActivityLogger::log('ai_document_deleted', null, "AI document \"{$doc->title}\" deleted");
        $this->documents->delete($doc);

        return response()->json(null, 204);
    }

    /** @return array<string, mixed> */
    private function present(AiDocument $d): array
    {
        return [
            'id' => $d->id,
            'title' => $d->title,
            'original_name' => $d->original_name,
            'size' => $d->size,
            'pages' => $d->pages,
            'characters' => $d->characters,
            'status' => $d->status,
            'is_active' => $d->is_active,
            'uploaded_by' => $d->uploader?->name,
            'created_at' => $d->created_at?->toIso8601String(),
        ];
    }
}
