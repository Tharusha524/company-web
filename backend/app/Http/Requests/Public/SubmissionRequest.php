<?php

namespace App\Http\Requests\Public;

use App\Services\Submissions\SpamGuard;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

/** Shared rules for every public form: contact fields, consent, honeypot and form token. */
abstract class SubmissionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, mixed> */
    protected function baseRules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:150'],
            'email' => ['required', 'string', 'email:rfc', 'max:191'],
            'phone' => ['nullable', 'string', 'regex:/^\+?[0-9()\-\s]{7,20}$/'],
            'consent' => ['accepted'],
            'form_token' => ['required', 'string', 'max:1000'],
            SpamGuard::HONEYPOT_FIELD => ['nullable', 'string', 'max:255'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator) {
            $problem = SpamGuard::tokenProblem($this->input('form_token'));
            // "too_fast" is handled silently as spam; invalid/expired tokens ask a real visitor to retry.
            if (in_array($problem, ['invalid', 'expired'], true)) {
                $validator->errors()->add('form_token', 'This form has expired. Please reload the page and try again.');
            }
        }];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'consent.accepted' => 'Please agree to the privacy policy so we can contact you.',
            'phone.regex' => 'Please enter a valid phone number.',
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'email' => is_string($this->email) ? mb_strtolower(trim($this->email)) : $this->email,
            'name' => is_string($this->name) ? trim(strip_tags($this->name)) : $this->name,
        ]);
    }
}
