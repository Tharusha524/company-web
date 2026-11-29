<?php

namespace App\Http\Requests\Public;

use App\Services\Submissions\PrivateFileStore;

class JobApplicationRequest extends SubmissionRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $rules = $this->baseRules();
        $rules['phone'][0] = 'required';

        return $rules + [
            'portfolio_url' => ['nullable', 'string', 'url:http,https', 'max:500'],
            'cover_letter' => ['nullable', 'string', 'max:5000'],
            'cv' => ['required', 'file', 'max:5120', 'extensions:'.implode(',', array_keys(PrivateFileStore::DOCUMENTS))],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return parent::messages() + [
            'cv.required' => 'Please attach your CV (PDF or Word, max 5 MB).',
            'cv.max' => 'Your CV must be 5 MB or smaller.',
            'cv.extensions' => 'Your CV must be a PDF or Word document.',
        ];
    }
}
