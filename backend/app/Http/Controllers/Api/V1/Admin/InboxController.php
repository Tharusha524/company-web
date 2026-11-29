<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\ContactEnquiry;
use App\Models\JobApplication;
use App\Models\QuoteRequest;
use App\Services\Submissions\PrivateFileStore;
use App\Support\ActivityLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Staff inbox for contact enquiries, quote requests and job applications.
 * Personal data: every action is permission-checked and sensitive access is logged.
 */
class InboxController extends Controller
{
    /** type => [model, view permission, manage permission, file column, file name column, label] */
    private const TYPES = [
        'enquiries' => [ContactEnquiry::class, 'enquiries.view', 'enquiries.manage', null, null, 'Contact enquiry'],
        'quotes' => [QuoteRequest::class, 'enquiries.view', 'enquiries.manage', 'attachment_path', 'attachment_original_name', 'Quote request'],
        'applications' => [JobApplication::class, 'applications.view', 'applications.manage', 'cv_path', 'cv_original_name', 'Job application'],
    ];

    private const STATUSES = ['new', 'in_progress', 'closed', 'spam'];

    public function index(Request $request, string $type): JsonResponse
    {
        [$model, $view] = $this->type($type);
        Gate::authorize($view);

        $f = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(self::STATUSES)],
            'assigned' => ['nullable', 'in:me,unassigned'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $items = $model::query()
            ->with('assignee:id,name')
            ->when($type === 'applications', fn (Builder $q) => $q->with('jobPosition:id,title'))
            ->when($f['status'] ?? null, fn (Builder $q, $s) => $q->where('status', $s), fn (Builder $q) => $q->where('is_spam', false))
            ->when(($f['assigned'] ?? null) === 'me', fn (Builder $q) => $q->where('assigned_to', $request->user()->id))
            ->when(($f['assigned'] ?? null) === 'unassigned', fn (Builder $q) => $q->whereNull('assigned_to'))
            ->when($f['search'] ?? null, function (Builder $q, string $s) {
                $like = '%'.addcslashes($s, '%_\\').'%';
                $q->where(fn (Builder $w) => $w->where('name', 'like', $like)->orWhere('email', 'like', $like)->orWhere('phone', 'like', $like));
            })
            ->latest()
            ->paginate($f['per_page'] ?? 25);

        return response()->json([
            'data' => $items->getCollection()->map(fn (Model $m) => $this->summary($type, $m)),
            'meta' => ['current_page' => $items->currentPage(), 'last_page' => $items->lastPage(), 'total' => $items->total()],
            'counts' => $model::query()->selectRaw('status, count(*) as total')->groupBy('status')->pluck('total', 'status'),
        ]);
    }

    public function show(string $type, int $id): JsonResponse
    {
        [$model, $view, , , , $label] = $this->type($type);
        Gate::authorize($view);

        $item = $model::with(['assignee:id,name', 'notes.user:id,name'])->findOrFail($id);
        if ($item instanceof QuoteRequest) {
            $item->load(['product', 'service']);
        }
        if ($item instanceof JobApplication) {
            $item->load('jobPosition');
            ActivityLogger::log('application_viewed', $item, "{$label} #{$item->id} viewed");
        }

        return response()->json(['data' => $this->detail($type, $item)]);
    }

    public function update(Request $request, string $type, int $id): JsonResponse
    {
        [$model, , $manage, , , $label] = $this->type($type);
        Gate::authorize($manage);

        $data = $request->validate([
            'status' => ['sometimes', Rule::in(self::STATUSES)],
            'assigned_to' => ['sometimes', 'nullable', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
        ]);

        $item = $model::findOrFail($id);
        if (array_key_exists('status', $data)) {
            $data['is_spam'] = $data['status'] === 'spam';
        }
        $item->update($data);

        ActivityLogger::log('submission_updated', $item, "{$label} #{$item->id} updated", array_intersect_key($data, array_flip(['status', 'assigned_to'])));

        return $this->show($type, $id);
    }

    public function addNote(Request $request, string $type, int $id): JsonResponse
    {
        [$model, , $manage] = $this->type($type);
        Gate::authorize($manage);

        $body = $request->validate(['body' => ['required', 'string', 'max:5000']])['body'];
        $item = $model::findOrFail($id);
        $item->notes()->create(['user_id' => $request->user()->id, 'body' => strip_tags($body)]);

        return $this->show($type, $id);
    }

    /** Streams a CV or attachment from private storage to an authorized user. */
    public function download(string $type, int $id): StreamedResponse
    {
        [$model, $view, , $fileColumn, $nameColumn, $label] = $this->type($type);
        Gate::authorize($view);
        abort_unless($fileColumn, 404);

        $item = $model::findOrFail($id);
        $path = $item->getAttribute($fileColumn);
        abort_unless($path && Storage::disk('local')->exists($path), 404);

        ActivityLogger::log('file_downloaded', $item, "{$label} #{$item->id}: file downloaded");

        $name = Str::slug(pathinfo((string) $item->getAttribute($nameColumn), PATHINFO_FILENAME)) ?: 'file';
        $ext = pathinfo($path, PATHINFO_EXTENSION);

        return Storage::disk('local')->download($path, "{$name}.{$ext}", [
            'Cache-Control' => 'no-store, private',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /** CSV export (enquiries and quotes only) for users with the export permission. */
    public function export(Request $request, string $type): StreamedResponse
    {
        [$model] = $this->type($type);
        abort_if($type === 'applications', 404);
        Gate::authorize('enquiries.export');

        ActivityLogger::log('submissions_exported', null, ucfirst($type).' exported to CSV');

        $columns = $type === 'quotes'
            ? ['id', 'created_at', 'status', 'name', 'email', 'phone', 'company', 'budget_range', 'timeline', 'description']
            : ['id', 'created_at', 'status', 'name', 'email', 'phone', 'company', 'subject', 'message'];

        return response()->streamDownload(function () use ($model, $columns) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // UTF-8 BOM so Excel shows Sinhala/Tamil correctly
            fputcsv($out, $columns);
            $model::query()->where('is_spam', false)->orderBy('id')->chunk(500, function ($rows) use ($out, $columns) {
                foreach ($rows as $row) {
                    // Prefix values that spreadsheet apps could treat as formulas (CSV injection).
                    fputcsv($out, array_map(fn ($c) => preg_replace('/^([=+\-@\t\r])/', "'$1", (string) $row->getAttribute($c)), $columns));
                }
            });
            fclose($out);
        }, "{$type}-".now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    /** Privacy request: permanently delete a submission and its file. */
    public function destroy(string $type, int $id): JsonResponse
    {
        [$model, , , $fileColumn, , $label] = $this->type($type);
        Gate::authorize('privacy.manage');

        $item = $model::findOrFail($id);
        if ($fileColumn) {
            PrivateFileStore::delete($item->getAttribute($fileColumn));
        }
        $item->notes()->delete();
        $item->delete();

        ActivityLogger::log('submission_deleted', null, "{$label} #{$id} permanently deleted (privacy request)");

        return response()->json(null, 204);
    }

    /* ---------------------------------------------------------------- */

    /** @return array{0: class-string<Model>, 1: string, 2: string, 3: ?string, 4: ?string, 5: string} */
    private function type(string $type): array
    {
        return self::TYPES[$type] ?? abort(404);
    }

    /** @return array<string, mixed> */
    private function summary(string $type, Model $m): array
    {
        return [
            'id' => $m->getKey(),
            'name' => $m->getAttribute('name'),
            'email' => $m->getAttribute('email'),
            'phone' => $m->getAttribute('phone'),
            'status' => $m->getAttribute('status'),
            'is_spam' => (bool) $m->getAttribute('is_spam'),
            'subject' => match ($type) {
                'applications' => $m->jobPosition?->title,
                'quotes' => Str::limit((string) $m->getAttribute('description'), 80),
                default => $m->getAttribute('subject') ?: Str::limit((string) $m->getAttribute('message'), 80),
            },
            'assignee' => $m->assignee?->name,
            'created_at' => $m->getAttribute('created_at')?->toIso8601String(),
        ];
    }

    /** @return array<string, mixed> */
    private function detail(string $type, Model $m): array
    {
        $base = $this->summary($type, $m) + [
            'assigned_to' => $m->getAttribute('assigned_to'),
            'spam_score' => $m->getAttribute('spam_score'),
            'consent_at' => $m->getAttribute('consent_at')?->toIso8601String(),
            'privacy_policy_version' => $m->getAttribute('privacy_policy_version'),
            'source_url' => $m->getAttribute('source_url'),
            'notified_at' => $m->getAttribute('notified_at')?->toIso8601String(),
            'notes' => $m->notes->map(fn ($n) => [
                'id' => $n->id, 'body' => $n->body, 'user' => $n->user?->name, 'created_at' => $n->created_at?->toIso8601String(),
            ])->values(),
        ];

        // array_merge (not +): type-specific values must override the list summary values.
        return array_merge($base, match ($type) {
            'enquiries' => ['company' => $m->getAttribute('company'), 'subject' => $m->getAttribute('subject'), 'message' => $m->getAttribute('message')],
            'quotes' => [
                'company' => $m->getAttribute('company'),
                'product' => $m->product?->name,
                'service' => $m->service?->title,
                'description' => $m->getAttribute('description'),
                'budget_range' => $m->getAttribute('budget_range'),
                'timeline' => $m->getAttribute('timeline'),
                'has_file' => (bool) $m->getAttribute('attachment_path'),
                'file_name' => $m->getAttribute('attachment_original_name'),
            ],
            'applications' => [
                'position' => $m->jobPosition?->title,
                'portfolio_url' => $m->getAttribute('portfolio_url'),
                'cover_letter' => $m->getAttribute('cover_letter'),
                'has_file' => true,
                'file_name' => $m->getAttribute('cv_original_name'),
                'file_size' => $m->getAttribute('cv_size'),
            ],
        });
    }
}
