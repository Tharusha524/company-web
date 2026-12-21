<?php

namespace App\Http\Requests\Public;

class WebinarFormRequest extends SubmissionRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->baseRules() + ['company' => ['nullable', 'string', 'max:191']];
    }
}
