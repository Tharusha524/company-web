<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Jobs\SendSmsAlert;
use App\Mail\PortalNotice;
use App\Models\Form;
use App\Models\FormSubmission;
use App\Models\SiteSetting;
use App\Services\Sales\LeadService;
use App\Services\Submissions\SpamGuard;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** Public side of forms built in the admin. */
class FormBuilderController extends Controller
{
    public function show(string $slug): JsonResponse
    {
        $form = Form::where('slug', $slug)->where('is_active', true)->firstOrFail();

        return response()->json(['data' => [
            'slug' => $form->slug, 'title' => $form->title, 'intro' => $form->intro,
            'submit_label' => $form->submit_label ?: 'Send', 'fields' => $this->localizedFields($form),
        ]])->header('Cache-Control', 'public, max-age=60');
    }

    public function submit(Request $request, string $slug): JsonResponse
    {
        $form = Form::where('slug', $slug)->where('is_active', true)->firstOrFail();
        $fields = $form->fields ?? [];

        $rules = [
            'consent' => ['accepted'],
            'form_token' => ['required', 'string', 'max:1000'],
            SpamGuard::HONEYPOT_FIELD => ['nullable', 'string', 'max:255'],
        ];
        foreach ($fields as $f) {
            $r = ! empty($f['required']) ? ['required'] : ['nullable'];
            $rules["fields.{$f['key']}"] = match ($f['type']) {
                'email' => [...$r, 'email:rfc', 'max:191'],
                'phone' => [...$r, 'regex:/^\+?[0-9()\-\s]{7,20}$/'],
                'textarea' => [...$r, 'string', 'max:5000'],
                'number' => [...$r, 'numeric', 'between:-1000000000,1000000000'],
                'date' => [...$r, 'date_format:Y-m-d'],
                'select' => [...$r, Rule::in($f['options'] ?? [])],
                'checkbox' => ! empty($f['required']) ? ['accepted'] : ['nullable', 'boolean'],
                default => [...$r, 'string', 'max:500'],
            };
        }
        $labels = collect($fields)->mapWithKeys(fn ($f) => ["fields.{$f['key']}" => mb_strtolower((string) $f['label'])])->all();
        $data = $request->validate($rules, ['consent.accepted' => 'Please agree to the privacy policy so we can contact you.'], $labels);

        $problem = SpamGuard::tokenProblem($request->input('form_token'));
        if (in_array($problem, ['invalid', 'expired'], true)) {
            throw ValidationException::withMessages(['form_token' => 'This form has expired. Please reload the page and try again.']);
        }

        $values = [];
        foreach ($fields as $f) {
            $v = $data['fields'][$f['key']] ?? null;
            $values[$f['key']] = $f['type'] === 'checkbox' ? (bool) $v : (is_string($v) ? trim(strip_tags($v)) : $v);
        }
        $spam = SpamGuard::evaluate($request, array_values(array_filter($values, 'is_string')));
        $pick = fn (callable $test) => collect($fields)->first($test);
        $emailField = $pick(fn ($f) => $f['type'] === 'email');
        $phoneField = $pick(fn ($f) => $f['type'] === 'phone');
        $nameField = $pick(fn ($f) => in_array($f['key'], ['name', 'full_name', 'your_name', 'contact_name'], true)) ?? $pick(fn ($f) => $f['type'] === 'text');
        $companyField = $pick(fn ($f) => in_array($f['key'], ['company', 'company_name', 'business', 'business_name'], true));

        $submission = FormSubmission::create([
            'form_id' => $form->id,
            'data' => $values,
            'name' => $nameField ? mb_substr((string) $values[$nameField['key']], 0, 150) ?: null : null,
            'email' => $emailField ? mb_strtolower((string) $values[$emailField['key']]) ?: null : null,
            'phone' => $phoneField ? $values[$phoneField['key']] ?: null : null,
            'company' => $companyField ? mb_substr((string) $values[$companyField['key']], 0, 191) ?: null : null,
            'is_spam' => $spam['is_spam'],
            'spam_score' => $spam['score'],
            'consent_at' => now(),
            'ip_address' => $request->ip(),
            'user_agent' => substr((string) $request->userAgent(), 0, 500),
        ]);

        if (! $spam['is_spam']) {
            if ($form->creates_lead && $submission->email) {
                $submission->name ??= $submission->email;
                LeadService::attach($submission, 'form');
            }
            $this->notify($form, $submission);
        }

        return response()->json(['message' => $form->success_message ?: 'Thank you. We have received your details and will contact you soon.'], 201);
    }

    /** @return array<int, array<string, mixed>> */
    private function localizedFields(Form $form): array
    {
        return array_map(fn ($f) => array_filter([
            'key' => $f['key'], 'type' => $f['type'], 'required' => (bool) ($f['required'] ?? false),
            'label' => $f['label'], 'placeholder' => $f['placeholder'] ?? null, 'help' => $f['help'] ?? null,
            'options' => $f['type'] === 'select' ? array_values($f['options'] ?? []) : null,
        ], fn ($v) => $v !== null), $form->fields ?? []);
    }

    private function notify(Form $form, FormSubmission $s): void
    {
        try {
            $to = array_values(array_filter((array) ($form->notify_emails ?: SiteSetting::where('key', 'notifications.enquiry_recipients')->first()?->value ?: [])));
            if ($to) {
                $lines = [];
                foreach ($form->fields ?? [] as $f) {
                    $v = $s->data[$f['key']] ?? null;
                    $lines[] = "**{$f['label']}:** ".(is_bool($v) ? ($v ? 'Yes' : 'No') : ($v === null || $v === '' ? '—' : $v));
                }
                Mail::to($to)->queue(new PortalNotice(
                    "New form: {$form->name}".($s->name ? " — {$s->name}" : ''), "New “{$form->name}” submission", $lines,
                    'Open in the admin', rtrim((string) config('app.frontend_url'), '/')."/admin/forms/{$form->id}",
                ));
            }
            if ($s->name || $s->email) {
                SendSmsAlert::forLead("“{$form->name}” form", (string) ($s->name ?? $s->email), $s->phone);
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }
}
