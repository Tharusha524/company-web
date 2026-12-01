<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Admin\ContentType;
use App\Admin\ContentTypes;
use App\Http\Controllers\Controller;
use App\Models\Media;
use App\Models\Redirect;
use App\Models\Revision;
use App\Services\Content\ReviewNotifier;
use App\Support\ActivityLogger;
use App\Support\TextSearch;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * Generic admin CRUD for publishable content (products, services, industries, projects, posts, jobs).
 *
 * Every save is validated, rich text is sanitized, a revision snapshot is kept, slug changes on
 * published items create 301 redirects, publishing needs the content.publish permission, and
 * everything is written to the activity log.
 */
class ContentController extends Controller
{
    private const LOCALES = ['en', 'si', 'ta'];

    public function index(Request $request, string $type): JsonResponse
    {
        $ct = $this->type($type);
        Gate::authorize($ct->permission);

        $f = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in(['draft', 'published', 'archived', 'trashed'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = $ct->model::query()
            ->when(($f['status'] ?? null) === 'trashed', fn ($q) => $q->onlyTrashed())
            ->when(in_array($f['status'] ?? null, ['draft', 'published', 'archived'], true), fn ($q) => $q->where('status', $f['status']))
            ->when($f['search'] ?? null, fn ($q, $s) => TextSearch::apply($q, [$ct->titleField], $s))
            ->orderBy('sort_order')->orderByDesc('updated_at');

        $page = $query->paginate($f['per_page'] ?? 25);

        return response()->json([
            'data' => $page->getCollection()->map(fn (Model $m) => [
                'id' => $m->getKey(),
                'title' => $m->getTranslation($ct->titleField, 'en', true),
                'slug' => $m->getAttribute('slug'),
                'status' => $m->getAttribute('status'),
                'published_at' => $m->getAttribute('published_at')?->toIso8601String(),
                'updated_at' => $m->getAttribute('updated_at')?->toIso8601String(),
                'deleted_at' => $m->getAttribute('deleted_at')?->toIso8601String(),
                'sort_order' => $m->getAttribute('sort_order'),
                'public_url' => $ct->publicUrl($m),
            ]),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }

    public function show(string $type, int $id): JsonResponse
    {
        $ct = $this->type($type);
        Gate::authorize($ct->permission);

        return response()->json(['data' => $this->present($ct, $this->find($ct, $id))]);
    }

    public function store(Request $request, string $type): JsonResponse
    {
        $ct = $this->type($type);
        Gate::authorize($ct->permission);

        $data = $this->validated($request, $ct);
        $this->authorizePublishing($request, $data['status'] ?? 'draft');

        $model = DB::transaction(function () use ($ct, $data, $request) {
            $model = new $ct->model;
            $this->fill($model, $ct, $data);
            $model->setAttribute('created_by', $request->user()->id);
            $model->setAttribute('updated_by', $request->user()->id);
            $model->save();
            $this->syncRelations($model, $ct, $data);

            return $model;
        });

        ActivityLogger::log('content_created', $model, "{$ct->label}: created “{$this->title($ct, $model)}”");

        return response()->json(['data' => $this->present($ct, $model->fresh())], 201);
    }

    /** Approver sends content back to draft with a note for the author. */
    public function sendBack(Request $request, string $type, int $id): JsonResponse
    {
        $ct = $this->type($type);
        Gate::authorize($ct->permission);
        abort_unless($request->user()->can('content.publish'), 403, 'Only people who can publish can send content back.');
        $note = trim(strip_tags((string) $request->validate(['note' => ['nullable', 'string', 'max:1000']])['note'] ?? ''));

        $model = $this->find($ct, $id);
        abort_unless($model->getAttribute('status') === 'review', 422, 'This is not waiting for approval.');
        $author = $model->getAttribute('updated_by');
        $model->forceFill(['status' => 'draft'])->save();
        ActivityLogger::log('content_sent_back', $model, "{$ct->label}: sent back “{$this->title($ct, $model)}”".($note ? " — {$note}" : ''));
        ReviewNotifier::decided($author, mb_strtolower($ct->label), $this->title($ct, $model), "/admin/content/{$type}/{$id}", false, $note ?: null);

        return response()->json(['data' => $this->present($ct, $model->fresh())]);
    }

    public function update(Request $request, string $type, int $id): JsonResponse
    {
        $ct = $this->type($type);
        Gate::authorize($ct->permission);

        $model = $this->find($ct, $id);
        $data = $this->validated($request, $ct, $model);
        $wasPublished = $model->getAttribute('status') === 'published';
        $wasInReview = $model->getAttribute('status') === 'review';
        $requester = $model->getAttribute('updated_by');
        $this->authorizePublishing($request, $data['status'] ?? $model->getAttribute('status'), $wasPublished);

        $oldSlug = $model->getAttribute('slug');

        DB::transaction(function () use ($ct, $model, $data, $request, $wasPublished, $oldSlug) {
            $this->snapshot($ct, $model, $request->user()->id);
            $this->fill($model, $ct, $data);
            $model->setAttribute('updated_by', $request->user()->id);
            $model->save();
            $this->syncRelations($model, $ct, $data);

            if ($wasPublished && $ct->publicPath && $oldSlug !== $model->getAttribute('slug')) {
                $this->redirectSlug($ct->publicPath, $oldSlug, $model->getAttribute('slug'));
            }
        });

        $action = ! $wasPublished && $model->getAttribute('status') === 'published' ? 'content_published' : 'content_updated';
        ActivityLogger::log($action, $model, "{$ct->label}: ".($action === 'content_published' ? 'published' : 'updated')." “{$this->title($ct, $model)}”");

        $editPath = "/admin/content/{$type}/{$id}";
        if (! $wasInReview && $model->getAttribute('status') === 'review') {
            ReviewNotifier::submitted(mb_strtolower($ct->label), $this->title($ct, $model), $editPath, $request->user());
        } elseif ($wasInReview && $model->getAttribute('status') === 'published' && $requester !== $request->user()->id) {
            ReviewNotifier::decided($requester, mb_strtolower($ct->label), $this->title($ct, $model), $editPath, true);
        }

        return response()->json(['data' => $this->present($ct, $model->fresh())]);
    }

    public function destroy(Request $request, string $type, int $id): JsonResponse
    {
        $ct = $this->type($type);
        Gate::authorize($ct->permission);

        $model = $this->find($ct, $id);
        $this->authorizePublishing($request, 'draft', $model->getAttribute('status') === 'published');
        $model->delete(); // soft delete — can be restored

        ActivityLogger::log('content_deleted', $model, "{$ct->label}: moved “{$this->title($ct, $model)}” to trash");

        return response()->json(null, 204);
    }

    public function restore(string $type, int $id): JsonResponse
    {
        $ct = $this->type($type);
        Gate::authorize($ct->permission);

        $model = $ct->model::onlyTrashed()->findOrFail($id);
        $model->restore();
        ActivityLogger::log('content_restored', $model, "{$ct->label}: restored “{$this->title($ct, $model)}”");

        return response()->json(['data' => $this->present($ct, $model->fresh())]);
    }

    public function revisions(string $type, int $id): JsonResponse
    {
        $ct = $this->type($type);
        Gate::authorize($ct->permission);
        $model = $this->find($ct, $id);

        $revisions = Revision::where('revisionable_type', $model->getMorphClass())->where('revisionable_id', $id)
            ->with('user:id,name')->latest('id')->limit(30)->get();

        return response()->json(['data' => $revisions->map(fn (Revision $r) => [
            'id' => $r->id,
            'user' => $r->user?->name,
            'title' => $r->data['attributes'][$ct->titleField]['en'] ?? null,
            'status' => $r->data['attributes']['status'] ?? null,
            'created_at' => $r->created_at?->toIso8601String(),
        ])]);
    }

    public function restoreRevision(Request $request, string $type, int $id, int $revisionId): JsonResponse
    {
        $ct = $this->type($type);
        Gate::authorize($ct->permission);
        $model = $this->find($ct, $id);

        $revision = Revision::where('revisionable_type', $model->getMorphClass())->where('revisionable_id', $id)->findOrFail($revisionId);
        $attributes = Arr::except($revision->data['attributes'] ?? [], ['id', 'created_at', 'updated_at', 'deleted_at', 'created_by']);

        // A restored version is always a draft until someone with publish rights publishes it.
        $attributes['status'] = $model->getAttribute('status') === 'published' && $request->user()->can('content.publish') ? 'published' : 'draft';

        DB::transaction(function () use ($ct, $model, $attributes, $revision, $request) {
            $this->snapshot($ct, $model, $request->user()->id, 'Before restoring revision #'.$revision->id);
            foreach ($attributes as $key => $value) {
                in_array($key, $ct->translatableFields(), true)
                    ? $model->setTranslations($key, (array) $value)
                    : $model->setAttribute($key, $value);
            }
            $model->setAttribute('updated_by', $request->user()->id);
            $model->save();
            foreach (array_keys($ct->relations) as $relation) {
                if (isset($revision->data['relations'][$relation])) {
                    $model->{$relation}()->sync($revision->data['relations'][$relation]);
                }
            }
        });

        ActivityLogger::log('content_revision_restored', $model, "{$ct->label}: restored an earlier version of “{$this->title($ct, $model)}”");

        return response()->json(['data' => $this->present($ct, $model->fresh())]);
    }

    /* ---------------------------------------------------------------- */

    private function type(string $key): ContentType
    {
        return ContentTypes::get($key) ?? abort(404);
    }

    private function find(ContentType $ct, int $id): Model
    {
        return $ct->model::findOrFail($id);
    }

    /** @return array<string, mixed> */
    private function validated(Request $request, ContentType $ct, ?Model $model = null): array
    {
        $table = (new $ct->model)->getTable();
        $rules = $ct->rules + [
            'slug' => ['required', 'string', 'max:191', ContentTypes::SLUG_RULE, Rule::unique($table, 'slug')->ignore($model?->getKey())],
        ];

        foreach ($ct->translatable as $field => $fieldRules) {
            $rules[$field] = ['nullable', 'array'];
            foreach (self::LOCALES as $locale) {
                // Only English is required; other languages are optional.
                $rules["{$field}.{$locale}"] = $locale === 'en' ? $fieldRules : array_map(fn ($r) => $r === 'required' ? 'nullable' : $r, $fieldRules);
                foreach ($this->itemRules($field) as $suffix => $itemRules) {
                    $rules["{$field}.{$locale}.{$suffix}"] = $itemRules;
                }
            }
        }
        foreach (['technologies'] as $listField) {
            if (isset($ct->rules[$listField])) {
                $rules["{$listField}.*"] = ['string', 'max:60'];
            }
        }
        foreach (array_keys($ct->relations) as $relation) {
            $related = (new $ct->relations[$relation])->getTable();
            $rules[$relation] = ['sometimes', 'array', 'max:50'];
            $rules["{$relation}.*"] = ['integer', "exists:{$related},id"];
        }

        $data = $request->validate($rules);

        if (($data['status'] ?? null) === 'published' && empty($data['published_at'])) {
            $data['published_at'] = $model?->getAttribute('published_at') ?? now();
        }

        return $data;
    }

    /** @return array<string, array<int, mixed>> nested rules for list-type translatable fields */
    private function itemRules(string $field): array
    {
        return match ($field) {
            'benefits', 'problems', 'deliverables', 'challenges' => ['*' => ['string', 'max:500']],
            'features' => ['*.title' => ['required', 'string', 'max:120'], '*.text' => ['nullable', 'string', 'max:500'], '*.icon' => ['nullable', Rule::in(ContentTypes::ICONS)]],
            'faqs' => ['*.question' => ['required', 'string', 'max:300'], '*.answer' => ['required', 'string', 'max:3000']],
            default => [],
        };
    }

    private function authorizePublishing(Request $request, string $newStatus, bool $wasPublished = false): void
    {
        if (($newStatus === 'published' || $wasPublished) && ! $request->user()->can('content.publish')) {
            abort(403, 'You can save drafts, but publishing (or changing published content) needs publish permission.');
        }
    }

    /** @param array<string, mixed> $data */
    private function fill(Model $model, ContentType $ct, array $data): void
    {
        foreach ($ct->translatable as $field => $_) {
            if (! array_key_exists($field, $data)) {
                continue;
            }
            foreach ((array) $data[$field] as $locale => $value) {
                if (in_array($field, $ct->rich, true) && is_string($value)) {
                    $value = clean($value, 'cms');
                }
                $value === null || $value === '' || $value === []
                    ? $model->forgetTranslation($field, $locale)
                    : $model->setTranslation($field, $locale, $value);
            }
        }

        $plain = Arr::only($data, array_merge(array_keys($ct->rules), ['slug']));
        foreach ($plain as $key => $value) {
            $model->setAttribute($key, $value);
        }
    }

    /** @param array<string, mixed> $data */
    private function syncRelations(Model $model, ContentType $ct, array $data): void
    {
        foreach (array_keys($ct->relations) as $relation) {
            if (array_key_exists($relation, $data)) {
                $model->{$relation}()->sync($data[$relation] ?? []);
            }
        }
    }

    private function snapshot(ContentType $ct, Model $model, int $userId, ?string $note = null): void
    {
        $relations = [];
        foreach (array_keys($ct->relations) as $relation) {
            $relations[$relation] = $model->{$relation}()->pluck($model->{$relation}()->getRelated()->getQualifiedKeyName())->all();
        }

        $attributes = $model->getAttributes();
        foreach ($ct->translatableFields() as $field) {
            $attributes[$field] = $model->getTranslations($field);
        }

        Revision::create([
            'revisionable_type' => $model->getMorphClass(),
            'revisionable_id' => $model->getKey(),
            'user_id' => $userId,
            'data' => ['attributes' => $attributes, 'relations' => $relations],
            'note' => $note,
        ]);
    }

    private function redirectSlug(string $prefix, string $old, string $new): void
    {
        $from = rtrim($prefix, '/').'/'.$old;
        $to = rtrim($prefix, '/').'/'.$new;

        Redirect::where('from_path', $to)->delete(); // avoid loops if an item is renamed back
        Redirect::where('to_path', $from)->update(['to_path' => $to]); // keep redirect chains to one hop
        Redirect::updateOrCreate(['from_path' => $from], ['to_path' => $to, 'status_code' => 301, 'is_active' => true, 'is_automatic' => true]);
    }

    private function title(ContentType $ct, Model $model): string
    {
        return (string) $model->getTranslation($ct->titleField, 'en', true);
    }

    /** @return array<string, mixed> full editable representation (all languages) */
    private function present(ContentType $ct, Model $model): array
    {
        $out = ['id' => $model->getKey(), 'slug' => $model->getAttribute('slug')];
        foreach ($ct->translatableFields() as $field) {
            $out[$field] = (object) $model->getTranslations($field);
        }
        foreach (array_keys($ct->rules) as $field) {
            $value = $model->getAttribute($field);
            $out[$field] = $value instanceof \DateTimeInterface ? $value->format(DATE_ATOM) : $value;
        }
        foreach (array_keys($ct->relations) as $relation) {
            $out[$relation] = $model->{$relation}()->pluck($model->{$relation}()->getRelated()->getQualifiedKeyName())->all();
        }
        // Preview URLs for attached images, so the editor can show thumbnails.
        $mediaFields = array_values(array_filter(array_keys($ct->rules), fn ($f) => in_array($f, ['logo_id', 'image_id', 'cover_image_id', 'og_image_id', 'brochure_id'], true)));
        $ids = array_filter(array_map(fn ($f) => $model->getAttribute($f), $mediaFields));
        $media = $ids ? Media::whereIn('id', $ids)->get()->keyBy('id') : collect();
        foreach ($mediaFields as $f) {
            $m = $media->get($model->getAttribute($f));
            $out[str_replace('_id', '_preview', $f)] = $m ? Storage::disk($m->disk)->url($m->path()) : null;
        }

        $out['public_url'] = $ct->publicUrl($model);
        $out['updated_at'] = $model->getAttribute('updated_at')?->toIso8601String();
        $out['deleted_at'] = $model->getAttribute('deleted_at')?->toIso8601String();

        return $out;
    }
}
