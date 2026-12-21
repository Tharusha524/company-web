<?php

namespace App\Http\Requests\Public;

/** A friend who opened a customer's personal invitation link. */
class InviteFormRequest extends SubmissionRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'phone' => ['required', 'string', 'regex:/^\+?[0-9()\-\s]{7,20}$/'],
            'company' => ['nullable', 'string', 'max:191'],
            'product' => ['nullable', 'string', 'max:191'],
            'message' => ['nullable', 'string', 'max:2000'],
        ] + $this->baseRules();
    }
}
