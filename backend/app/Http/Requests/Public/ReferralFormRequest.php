<?php

namespace App\Http\Requests\Public;

/** "Recommend a friend": the person filling it in gives their own and their friend's details. */
class ReferralFormRequest extends SubmissionRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return $this->baseRules() + self::friendRules();
    }

    /** Also used by the customer portal. @return array<string, mixed> */
    public static function friendRules(): array
    {
        return [
            'friend_name' => ['required', 'string', 'min:2', 'max:150'],
            'friend_phone' => ['required', 'string', 'regex:/^\+?[0-9()\-\s]{9,20}$/'],
            'friend_email' => ['nullable', 'string', 'email:rfc', 'max:191'],
            'friend_company' => ['nullable', 'string', 'max:191'],
            'product' => ['nullable', 'string', 'max:191'],
            'message' => ['nullable', 'string', 'max:2000'],
            'friend_agreed' => ['accepted'],
        ];
    }

    /** @return array<string, string> */
    public static function friendMessages(): array
    {
        return [
            'friend_agreed.accepted' => 'Please ask your friend first, then tick this box.',
            'friend_phone.regex' => 'Please enter a valid phone number.',
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return parent::messages() + self::friendMessages();
    }

    /** @return array<string, string> */
    public function attributes(): array
    {
        return ['friend_name' => 'friend’s name', 'friend_phone' => 'friend’s phone number', 'friend_email' => 'friend’s email'];
    }
}
