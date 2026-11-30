<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Sends short SMS alerts to staff. Driver is set in .env:
 *   SMS_DRIVER=notifylk  (Notify.lk, Sri Lanka) with NOTIFYLK_USER_ID, NOTIFYLK_API_KEY, NOTIFYLK_SENDER_ID
 *   SMS_DRIVER=log       (default — writes the message to the log instead of sending)
 */
final class SmsSender
{
    /** Converts "+94 77 791 2897" / "0777912897" to Notify.lk format "94777912897". */
    public static function normalize(string $phone): ?string
    {
        $digits = preg_replace('/\D+/', '', $phone) ?? '';
        if (str_starts_with($digits, '0') && strlen($digits) === 10) {
            $digits = '94'.substr($digits, 1);
        }

        return preg_match('/^\d{9,15}$/', $digits) === 1 ? $digits : null;
    }

    public static function isConfigured(): bool
    {
        return config('services.sms.driver') !== 'notifylk'
            || (config('services.sms.notifylk.user_id') && config('services.sms.notifylk.api_key') && config('services.sms.notifylk.sender_id'));
    }

    /** @param array<int, string> $numbers */
    public static function send(array $numbers, string $message): void
    {
        $message = mb_substr($message, 0, 300);
        $numbers = array_values(array_unique(array_filter(array_map(self::normalize(...), $numbers))));

        foreach ($numbers as $to) {
            if (config('services.sms.driver') !== 'notifylk') {
                Log::info('SMS (log driver)', ['to' => $to, 'message' => $message]);

                continue;
            }

            $response = Http::asForm()->timeout(15)->post('https://app.notify.lk/api/v1/send', [
                'user_id' => config('services.sms.notifylk.user_id'),
                'api_key' => config('services.sms.notifylk.api_key'),
                'sender_id' => config('services.sms.notifylk.sender_id'),
                'to' => $to,
                'message' => $message,
            ]);

            if (! $response->successful() || $response->json('status') !== 'success') {
                throw new RuntimeException('SMS could not be sent (HTTP '.$response->status().').');
            }
        }
    }
}
