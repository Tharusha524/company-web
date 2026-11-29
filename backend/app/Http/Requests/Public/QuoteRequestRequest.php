<?php

namespace App\Http\Requests\Public;

use App\Services\Submissions\PrivateFileStore;

class QuoteRequestRequest extends SubmissionRequest
{
    public const BUDGETS = ['under_250k', '250k_1m', '1m_3m', 'over_3m', 'not_sure'];

    public const TIMELINES = ['asap', '1_3_months', '3_6_months', 'flexible'];

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->baseRules() + [
            'company' => ['nullable', 'string', 'max:191'],
            'product' => ['nullable', 'string', 'max:191'],
            'service' => ['nullable', 'string', 'max:191'],
            'description' => ['required', 'string', 'min:20', 'max:5000'],
            'budget_range' => ['nullable', 'in:'.implode(',', self::BUDGETS)],
            'timeline' => ['nullable', 'in:'.implode(',', self::TIMELINES)],
            'attachment' => ['nullable', 'file', 'max:10240', 'extensions:'.implode(',', array_keys(PrivateFileStore::ATTACHMENTS))],
        ];
    }
}
