<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Form;
use App\Models\FormSubmission;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Form builder: create forms without coding, and read what people send. */
class FormsController extends Controller
{
    public function index(): JsonResponse
    {
        Gate::authorize('forms.manage');

        return response()->json(['data' => Form::withCount([
            'submissions as new_count' => fn ($q) => $q->where('status', 'new')->where('is_spam', false),
            'submissions as total_count' => fn ($q) => $q->where('is_spam', false),
        ])->orderBy('name')->get()->map(fn (Form $f) => [
            'id' => $f->id, 'name' => $f->name, 'slug' => $f->slug, 'is_active' => $f->is_active,
            'fields_count' => count($f->fields ?? []), 'new_count' => $f->new_count, 'total_count' => $f->total_count,
        ])]);
    }

    public function show(int $id): JsonResponse
    {
        Gate::authorize('forms.manage');

        return response()->json(['data' => $this->present(Form::findOrFail($id))]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('forms.manage');
        $form = new Form;
        $this->fill($request, $form);
        ActivityLogger::log('form_created', $form, "Form created: {$form->name}");

        return response()->json(['data' => $this->present($form)], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('forms.manage');
        $form = Form::findOrFail($id);
        $this->fill($request, $form);
        ActivityLogger::log('form_updated', $form, "Form updated: {$form->name}");

        return response()->json(['data' => $this->present($form)]);
    }

    public function destroy(int $id): JsonResponse
    {
        Gate::authorize('forms.manage');
        $form = Form::findOrFail($id);
        $name = $form->name;
        $form->delete();
        ActivityLogger::log('form_deleted', null, "Form deleted with its submissions: {$name}");

        return response()->json(null, 204);
    }

    public function submissions(Request $request, int $id): JsonResponse
    {
        Gate::authorize('forms.manage');
        $form = Form::findOrFail($id);
        $status = $request->validate(['status' => ['nullable', Rule::in(['new', 'in_progress', 'closed', 'spam', 'all'])]])['status'] ?? 'all';
        $items = $form->submissions()
            ->when($status === 'spam', fn ($q) => $q->where('is_spam', true), fn ($q) => $q->where('is_spam', false))
            ->when(! in_array($status, ['all', 'spam'], true), fn ($q) => $q->where('status', $status))
            ->latest()->limit(500)->get();

        return response()->json(['data' => $items->map(fn (FormSubmission $s) => [
            'id' => $s->id, 'data' => $s->data, 'name' => $s->name, 'email' => $s->email, 'phone' => $s->phone,
            'status' => $s->status, 'is_spam' => $s->is_spam, 'lead_id' => $s->lead_id, 'created_at' => $s->created_at->toIso8601String(),
        ])]);
    }

    public function updateSubmission(Request $request, int $id, int $submissionId): JsonResponse
    {
        Gate::authorize('forms.manage');
        $s = FormSubmission::where('form_id', $id)->findOrFail($submissionId);
        $s->update($request->validate(['status' => ['required', Rule::in(['new', 'in_progress', 'closed'])]]));

        return response()->json(['data' => ['id' => $s->id, 'status' => $s->status]]);
    }

    public function export(int $id): StreamedResponse
    {
        Gate::authorize('forms.manage');
        $form = Form::findOrFail($id);
        $fields = $form->fields ?? [];
        ActivityLogger::log('form_exported', $form, "Form submissions exported: {$form->name}");

        return response()->streamDownload(function () use ($form, $fields) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // so Excel opens Sinhala/Tamil text correctly
            fputcsv($out, ['Date', ...array_map(fn ($f) => $f['label'], $fields), 'Status']);
            $form->submissions()->where('is_spam', false)->oldest()->chunk(200, function ($rows) use ($out, $fields) {
                foreach ($rows as $s) {
                    // Cells starting with = + - @ are prefixed so spreadsheets never run them as formulas.
                    $safe = fn ($v) => is_string($v) && preg_match('/^[=+\-@]/', $v) ? "'".$v : (is_bool($v) ? ($v ? 'Yes' : 'No') : $v);
                    fputcsv($out, [$s->created_at->format('Y-m-d H:i'), ...array_map(fn ($f) => $safe($s->data[$f['key']] ?? ''), $fields), $s->status]);
                }
            });
            fclose($out);
        }, "{$form->slug}-".now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8', 'Cache-Control' => 'no-store']);
    }

    /* ---------------------------------------------------------------- */

    private function fill(Request $request, Form $form): void
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'slug' => ['required', 'string', 'max:100', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', Rule::notIn(['token']), Rule::unique('forms', 'slug')->ignore($form->id)],
            'title' => ['required', 'array'], 'title.en' => ['required', 'string', 'max:150'],
            'intro' => ['nullable', 'array'], 'intro.en' => ['nullable', 'string', 'max:1000'],
            'submit_label' => ['nullable', 'array'], 'submit_label.en' => ['nullable', 'string', 'max:40'],
            'success_message' => ['nullable', 'array'], 'success_message.en' => ['nullable', 'string', 'max:500'],
            'notify_emails' => ['nullable', 'array', 'max:5'], 'notify_emails.*' => ['email', 'max:191'],
            'creates_lead' => ['boolean'],
            'is_active' => ['boolean'],
            'fields' => ['required', 'array', 'min:1', 'max:30'],
            'fields.*.key' => ['required', 'string', 'regex:/^[a-z][a-z0-9_]{0,39}$/', 'distinct'],
            'fields.*.label' => ['required', 'string', 'max:150'],
            'fields.*.type' => ['required', Rule::in(Form::TYPES)],
            'fields.*.required' => ['boolean'],
            'fields.*.placeholder' => ['nullable', 'string', 'max:150'],
            'fields.*.help' => ['nullable', 'string', 'max:300'],
            'fields.*.options' => ['nullable', 'array', 'max:30'],
            'fields.*.options.*' => ['string', 'max:150'],
        ], ['fields.*.key.regex' => 'Field codes use lowercase letters, numbers and _ (for example “company_name”).', 'fields.*.key.distinct' => 'Each field needs a different code.']);

        foreach ($data['fields'] as $i => $f) {
            if ($f['type'] === 'select' && count(array_filter($f['options'] ?? [])) < 2) {
                throw ValidationException::withMessages(["fields.{$i}.options" => 'A choice list needs at least two options.']);
            }
        }

        $clean = fn ($v) => is_string($v) ? trim(strip_tags($v)) : $v;
        $form->fill([
            'name' => $clean($data['name']), 'slug' => $data['slug'],
            'notify_emails' => array_values($data['notify_emails'] ?? []),
            'creates_lead' => $data['creates_lead'] ?? true, 'is_active' => $data['is_active'] ?? true,
            'fields' => array_map(fn ($f) => array_filter([
                'key' => $f['key'], 'label' => $clean($f['label']), 'type' => $f['type'], 'required' => (bool) ($f['required'] ?? false),
                'placeholder' => $clean($f['placeholder'] ?? null) ?: null, 'help' => $clean($f['help'] ?? null) ?: null,
                'options' => $f['type'] === 'select' ? array_values(array_filter(array_map($clean, $f['options'] ?? []))) : null,
            ], fn ($v) => $v !== null), $data['fields']),
        ]);
        foreach (['title', 'intro', 'submit_label', 'success_message'] as $field) {
            $value = $clean($data[$field]['en'] ?? null);
            $value ? $form->setTranslation($field, 'en', $value) : $form->forgetTranslation($field, 'en');
        }
        $form->save();
    }

    /** @return array<string, mixed> */
    private function present(Form $f): array
    {
        return [
            'id' => $f->id, 'name' => $f->name, 'slug' => $f->slug, 'is_active' => $f->is_active, 'creates_lead' => $f->creates_lead,
            'notify_emails' => $f->notify_emails ?? [], 'fields' => $f->fields ?? [],
            'title' => (object) $f->getTranslations('title'), 'intro' => (object) $f->getTranslations('intro'),
            'submit_label' => (object) $f->getTranslations('submit_label'), 'success_message' => (object) $f->getTranslations('success_message'),
        ];
    }
}
