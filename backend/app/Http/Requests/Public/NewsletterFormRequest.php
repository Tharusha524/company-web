<?php

namespace App\Http\Requests\Public;

use Illuminate\Support\Arr;

class NewsletterFormRequest extends SubmissionRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return Arr::except($this->baseRules(), ['name', 'phone']);
    }
}
