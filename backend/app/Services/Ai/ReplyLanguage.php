<?php

namespace App\Services\Ai;

/**
 * Small, cheap AI models do not always answer in the customer's language, so the script of
 * the customer's message is detected here and the AI is told exactly which language to use.
 */
final class ReplyLanguage
{
    public static function rule(string $customerText): string
    {
        $language = match (true) {
            (bool) preg_match('/\p{Sinhala}/u', $customerText) => 'Sinhala (සිංහල)',
            (bool) preg_match('/\p{Tamil}/u', $customerText) => 'Tamil (தமிழ்)',
            default => null,
        };

        return $language
            ? "\n\nIMPORTANT: The customer wrote in {$language}. Write your whole reply in {$language} script. Keep product names, prices and web addresses as they are."
            : '';
    }
}
