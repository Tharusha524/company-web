<?php

namespace App\Http\Requests\Public;

use Illuminate\Validation\Rule;

class BookingFormRequest extends SubmissionRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->baseRules() + [
            'phone' => ['required', 'string', 'regex:/^\+?[0-9()\-\s]{7,20}$/'],
            'company' => ['nullable', 'string', 'max:191'],
            'product' => ['nullable', 'string', 'max:191'],
            'date' => ['required', 'date_format:Y-m-d'],
            'time' => ['required', 'date_format:H:i'],
            'mode' => ['required', Rule::in(['online', 'onsite', 'phone'])],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
