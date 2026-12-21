<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Client;
use App\Models\Media;
use App\Models\Plan;
use App\Models\PostCategory;
use App\Models\ProductCategory;
use App\Models\ProjectCategory;
use App\Models\Redirect;
use App\Models\ServiceCategory;
use App\Models\Tag;
use App\Models\TeamMember;
use App\Models\Testimonial;
use App\Support\ActivityLogger;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Simple admin lists: team, testimonials, clients, categories, tags and redirects.
 *
 * Trust rules enforced here (not just in the UI):
 *  - a testimonial is public only when approved (by someone with testimonials.approve) AND consent is recorded;
 *    editing the quote or author of an approved testimonial sends it back to "pending";
 *  - a client logo can be shown only when written display permission is recorded.
 */
class CollectionController extends Controller
{
    private const SLUG = 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/';

    /** @return array{model: class-string<Model>, permission: string, translatable: array<int,string>, rules: callable, order: string, label: string, title: string} */
    private function config(string $type): array
    {
        $media = ['nullable', 'integer', 'exists:media,id'];
        $category = fn (string $model, string $label) => [
            'model' => $model, 'label' => $label, 'title' => 'name', 'order' => 'sort_order', 'translatable' => ['name'],
            'permission' => match ($model) {
                ProductCategory::class => 'products.manage',
                ServiceCategory::class => 'services.manage',
                ProjectCategory::class => 'projects.manage',
                default => 'posts.manage',
            },
            'rules' => fn (?Model $m) => [
                'name.en' => ['required', 'string', 'max:120'],
                'slug' => ['required', 'string', 'max:191', self::SLUG, Rule::unique((new $model)->getTable(), 'slug')->ignore($m?->getKey())],
                'sort_order' => ['nullable', 'integer', 'min:0'],
            ],
        ];

        return match ($type) {
            'team' => [
                'model' => TeamMember::class, 'permission' => 'team.manage', 'label' => 'Team member', 'title' => 'name', 'order' => 'sort_order',
                'translatable' => ['role', 'bio'],
                'rules' => fn () => [
                    'name' => ['required', 'string', 'max:150'],
                    'role.en' => ['required', 'string', 'max:120'],
                    'bio.en' => ['nullable', 'string', 'max:1500'],
                    'photo_id' => $media,
                    'social_links' => ['nullable', 'array', 'max:5'],
                    'social_links.*.label' => ['required', 'string', 'max:40'],
                    'social_links.*.url' => ['required', 'url:https', 'max:300'],
                    'is_leadership' => ['boolean'],
                    'is_visible' => ['boolean'],
                    'sort_order' => ['nullable', 'integer', 'min:0'],
                ],
            ],
            'clients' => [
                'model' => Client::class, 'permission' => 'clients.manage', 'label' => 'Client', 'title' => 'name', 'order' => 'sort_order',
                'translatable' => [],
                'rules' => fn () => [
                    'name' => ['required', 'string', 'max:191'],
                    'logo_id' => $media,
                    'website_url' => ['nullable', 'url:http,https', 'max:500'],
                    'display_permission' => ['boolean'],
                    'is_visible' => ['boolean', Rule::prohibitedIf(fn () => request()->boolean('is_visible') && ! request()->boolean('display_permission'))],
                    'sort_order' => ['nullable', 'integer', 'min:0'],
                ],
            ],
            'testimonials' => [
                'model' => Testimonial::class, 'permission' => 'testimonials.manage', 'label' => 'Testimonial', 'title' => 'author_name', 'order' => 'sort_order',
                'translatable' => ['author_title', 'quote'],
                'rules' => fn () => [
                    'author_name' => ['required', 'string', 'max:191'],
                    'author_title.en' => ['nullable', 'string', 'max:191'],
                    'company_name' => ['nullable', 'string', 'max:191'],
                    'quote.en' => ['required', 'string', 'max:1500'],
                    'photo_id' => $media,
                    'client_id' => ['nullable', 'integer', 'exists:clients,id'],
                    'consent_obtained' => ['boolean'],
                    'is_visible' => ['boolean'],
                    'sort_order' => ['nullable', 'integer', 'min:0'],
                ],
            ],
            'plans' => [
                'model' => Plan::class, 'permission' => 'products.manage', 'label' => 'Pricing plan', 'title' => 'name', 'order' => 'sort_order',
                'translatable' => ['name', 'price_label', 'description', 'features'],
                'rules' => fn () => [
                    'product_id' => ['required', 'integer', 'exists:products,id'],
                    'name.en' => ['required', 'string', 'max:80'],
                    'price_label.en' => ['nullable', 'string', 'max:60'],
                    'period' => ['nullable', Rule::in(['one_time', 'month', 'year'])],
                    'description.en' => ['nullable', 'string', 'max:300'],
                    'features.en' => ['nullable', 'string', 'max:2000'],
                    'is_highlighted' => ['boolean'],
                    'is_visible' => ['boolean'],
                    'sort_order' => ['nullable', 'integer', 'min:0'],
                ],
            ],
            'product-categories' => $category(ProductCategory::class, 'Product category'),
            'service-categories' => $category(ServiceCategory::class, 'Service category'),
            'project-categories' => $category(ProjectCategory::class, 'Project category'),
            'post-categories' => $category(PostCategory::class, 'Article category'),
            // Tags have no order number (no such column): they are listed by their address name.
            'tags' => array_merge($tags = $category(Tag::class, 'Tag'), [
                'order' => 'slug',
                'rules' => fn (?Model $m) => Arr::except($tags['rules']($m), 'sort_order'),
            ]),
            'redirects' => [
                'model' => Redirect::class, 'permission' => 'seo.manage', 'label' => 'Redirect', 'title' => 'from_path', 'order' => 'from_path',
                'translatable' => [],
                'rules' => fn (?Model $m) => [
                    'from_path' => ['required', 'string', 'max:500', 'regex:~^/(?!api/|admin|sanctum/)[^\s?#]*$~', Rule::unique('redirects', 'from_path')->ignore($m?->getKey())],
                    'to_path' => ['required', 'string', 'max:500', 'regex:~^(/[^\s]*|https?://[^\s]+)$~', 'different:from_path'],
                    'status_code' => ['required', Rule::in([301, 302])],
                    'is_active' => ['boolean'],
                ],
            ],
            default => abort(404),
        };
    }

    public function index(Request $request, string $type): JsonResponse
    {
        $c = $this->config($type);
        Gate::authorize($c['permission']);

        $items = $c['model']::query()->orderBy($c['order'])->orderBy('id')->limit(500)->get();

        return response()->json(['data' => $items->map(fn (Model $m) => $this->present($c, $m))->values()]);
    }

    public function store(Request $request, string $type): JsonResponse
    {
        $c = $this->config($type);
        Gate::authorize($c['permission']);

        $model = new $c['model'];
        $this->fill($request, $c, $model, $type);
        $model->save();
        ActivityLogger::log('collection_created', $model, "{$c['label']} added: {$this->title($c, $model)}");

        return response()->json(['data' => $this->present($c, $model->fresh())], 201);
    }

    public function update(Request $request, string $type, int $id): JsonResponse
    {
        $c = $this->config($type);
        Gate::authorize($c['permission']);

        $model = $c['model']::findOrFail($id);
        $this->fill($request, $c, $model, $type);
        $model->save();
        ActivityLogger::log('collection_updated', $model, "{$c['label']} updated: {$this->title($c, $model)}");

        return response()->json(['data' => $this->present($c, $model->fresh())]);
    }

    public function destroy(string $type, int $id): JsonResponse
    {
        $c = $this->config($type);
        Gate::authorize($c['permission']);

        $model = $c['model']::findOrFail($id);
        $title = $this->title($c, $model);
        $model->delete();
        ActivityLogger::log('collection_deleted', null, "{$c['label']} deleted: {$title}");

        return response()->json(null, 204);
    }

    /** Approve or reject a testimonial (separate permission from editing). */
    public function review(Request $request, int $id, string $decision): JsonResponse
    {
        Gate::authorize('testimonials.approve');
        abort_unless(in_array($decision, ['approve', 'reject'], true), 404);

        $t = Testimonial::findOrFail($id);
        if ($decision === 'approve' && ! $t->consent_obtained) {
            throw ValidationException::withMessages(['consent_obtained' => 'Record the customer’s consent before approving.']);
        }

        $t->forceFill([
            'approval_status' => $decision === 'approve' ? 'approved' : 'rejected',
            'approved_by' => $decision === 'approve' ? $request->user()->id : null,
            'approved_at' => $decision === 'approve' ? now() : null,
            'is_visible' => $decision === 'approve' ? $t->is_visible : false,
        ])->save();

        ActivityLogger::log("testimonial_{$decision}d", $t, "Testimonial from {$t->author_name} {$decision}d");

        return response()->json(['data' => $this->present($this->config('testimonials'), $t->fresh())]);
    }

    /* ---------------------------------------------------------------- */

    private function fill(Request $request, array $c, Model $model, string $type): void
    {
        $data = $request->validate(($c['rules'])($model->exists ? $model : null));

        if ($type === 'testimonials') {
            $changedClaim = $model->exists && (
                ($data['quote']['en'] ?? null) !== $model->getTranslation('quote', 'en', false)
                || ($data['author_name'] ?? null) !== $model->author_name
            );
            if (! $model->exists || $changedClaim) {
                $model->forceFill(['approval_status' => 'pending', 'approved_by' => null, 'approved_at' => null]);
            }
            // Never visible unless approved and consented.
            $approved = $model->approval_status === 'approved';
            if (($data['is_visible'] ?? false) && (! $approved || ! ($data['consent_obtained'] ?? false))) {
                $data['is_visible'] = false;
            }
        }

        foreach ($c['translatable'] as $field) {
            if (array_key_exists($field, $data)) {
                $value = $data[$field]['en'] ?? null;
                $value === null || $value === ''
                    ? $model->forgetTranslation($field, 'en')
                    : $model->setTranslation($field, 'en', strip_tags((string) $value));
                unset($data[$field]);
            }
        }
        foreach ($data as $key => $value) {
            $model->setAttribute($key, is_string($value) && ! in_array($key, ['to_path', 'from_path', 'website_url'], true) ? strip_tags($value) : $value);
        }
    }

    private function title(array $c, Model $model): string
    {
        $v = $model->getAttribute($c['title']);

        return is_array($v) ? (string) ($v['en'] ?? '') : (in_array($c['title'], $c['translatable'], true) ? (string) $model->getTranslation($c['title'], 'en') : (string) $v);
    }

    /** @return array<string, mixed> */
    private function present(array $c, Model $model): array
    {
        $out = $model->attributesToArray();
        foreach ($c['translatable'] as $field) {
            $out[$field] = (object) $model->getTranslations($field);
        }
        foreach (['photo_id', 'logo_id'] as $f) {
            if (array_key_exists($f, $out)) {
                $m = $out[$f] ? Media::find($out[$f]) : null;
                $out[str_replace('_id', '_preview', $f)] = $m ? Storage::disk($m->disk)->url($m->path()) : null;
            }
        }
        unset($out['deleted_at'], $out['created_by'], $out['updated_by']);

        return $out;
    }
}
