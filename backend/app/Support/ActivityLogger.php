<?php

namespace App\Support;

use App\Models\ActivityLog;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Arr;

/**
 * Records sensitive admin actions. Never pass passwords, tokens or CV contents.
 */
final class ActivityLogger
{
    private const FORBIDDEN_KEYS = ['password', 'password_confirmation', 'current_password', 'token', 'two_factor_secret',
        'two_factor_recovery_codes', 'remember_token', 'code', 'recovery_code'];

    /** @param array<string, mixed> $properties */
    public static function log(string $action, ?Model $subject = null, ?string $description = null, array $properties = [], ?int $userId = null): ActivityLog
    {
        $request = request();

        return ActivityLog::create([
            'user_id' => $userId ?? $request?->user()?->getKey(),
            'action' => $action,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
            'description' => $description,
            'properties' => Arr::except($properties, self::FORBIDDEN_KEYS) ?: null,
            'ip_address' => $request?->ip(),
            'user_agent' => substr((string) $request?->userAgent(), 0, 500) ?: null,
        ]);
    }
}
