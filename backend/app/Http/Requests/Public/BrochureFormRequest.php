<?php

namespace App\Http\Requests\Public;

class BrochureFormRequest extends SubmissionRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->baseRules() + [
            'company' => ['nullable', 'string', 'max:191'],
        ];
    }
}
