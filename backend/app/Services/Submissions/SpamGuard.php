<?php

namespace App\Services\Submissions;

use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;

/**
 * Spam protection without paid services:
 *  1. Honeypot field ("website") that real visitors never see.
 *  2. Time trap: a server-issued, encrypted form token must be at least 3 seconds old.
 *  3. Content heuristics: too many links, common spam phrases.
 * Spam is stored and flagged (never silently lost), but staff are not notified.
 */
final class SpamGuard
{
    public const HONEYPOT_FIELD = 'website';

    public const MIN_SECONDS = 3;

    public const MAX_TOKEN_AGE = 7200; // 2 hours

    public const SPAM_THRESHOLD = 50;

    private const PHRASES = ['viagra', 'casino', 'crypto investment', 'seo services', 'backlinks', 'guest post', 'loan offer', 'bitcoin'];

    public static function issueToken(): string
    {
        return Crypt::encryptString(json_encode(['t' => now()->getTimestamp()]));
    }

    /** Returns null when the token is valid, otherwise the reason it is not. */
    public static function tokenProblem(?string $token): ?string
    {
        if (! $token) {
            return 'missing';
        }

        try {
            $issued = (int) (json_decode(Crypt::decryptString($token), true)['t'] ?? 0);
        } catch (DecryptException) {
            return 'invalid';
        }

        $age = now()->getTimestamp() - $issued;

        return match (true) {
            $age > self::MAX_TOKEN_AGE => 'expired',
            $age < self::MIN_SECONDS => 'too_fast',
            default => null,
        };
    }

    /**
     * @param  array<int, string|null>  $texts  free-text fields to inspect
     * @return array{score: int, is_spam: bool}
     */
    public static function evaluate(Request $request, array $texts): array
    {
        $score = 0;

        if (filled($request->input(self::HONEYPOT_FIELD))) {
            $score += 100;
        }

        if (self::tokenProblem($request->input('form_token')) === 'too_fast') {
            $score += 60;
        }

        $content = mb_strtolower(implode(' ', array_filter($texts)));
        $links = preg_match_all('~https?://|www\.~i', $content);
        if ($links > 2) {
            $score += min(60, ($links - 2) * 20);
        }

        foreach (self::PHRASES as $phrase) {
            if (str_contains($content, $phrase)) {
                $score += 40;
            }
        }

        $score = min(100, $score);

        return ['score' => $score, 'is_spam' => $score >= self::SPAM_THRESHOLD];
    }
}
