<?php

namespace App\Services\WhatsApp;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Talks to the WhatsApp Cloud API (Meta). Off until WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID,
 * WHATSAPP_APP_SECRET and WHATSAPP_VERIFY_TOKEN are in .env. Bound in the container so
 * tests can swap in a fake.
 */
class WhatsAppCloud
{
    public function isConfigured(): bool
    {
        return filled(config('services.whatsapp.token'))
            && filled(config('services.whatsapp.phone_number_id'))
            && filled(config('services.whatsapp.app_secret'))
            && filled(config('services.whatsapp.verify_token'));
    }

    /** Meta signs every webhook call with the app secret; anything else is rejected. */
    public function validSignature(string $rawBody, ?string $header): bool
    {
        $secret = (string) config('services.whatsapp.app_secret');
        if ($secret === '' || ! is_string($header) || ! str_starts_with($header, 'sha256=')) {
            return false;
        }

        return hash_equals('sha256='.hash_hmac('sha256', $rawBody, $secret), $header);
    }

    /**
     * Sends a text message.
     *
     * @return array{id: ?string, error: ?string}
     */
    public function sendText(string $to, string $body): array
    {
        if (! $this->isConfigured()) {
            return ['id' => null, 'error' => 'WhatsApp is not connected'];
        }

        $result = $this->post([
            'messaging_product' => 'whatsapp',
            'recipient_type' => 'individual',
            'to' => $to,
            'type' => 'text',
            'text' => ['preview_url' => true, 'body' => mb_substr($body, 0, 4000)],
        ]);

        return ['id' => $result['messages'][0]['id'] ?? null, 'error' => $result['error'] ?? (isset($result['messages']) ? null : 'unknown error')];
    }

    /** Shows the customer blue ticks: their message has been read. */
    public function markRead(string $waMessageId): void
    {
        if ($this->isConfigured()) {
            $this->post(['messaging_product' => 'whatsapp', 'status' => 'read', 'message_id' => $waMessageId]);
        }
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function post(array $payload): array
    {
        $url = sprintf('https://graph.facebook.com/%s/%s/messages', config('services.whatsapp.graph_version', 'v23.0'), config('services.whatsapp.phone_number_id'));
        try {
            $response = Http::withToken((string) config('services.whatsapp.token'))->acceptJson()->timeout(20)->post($url, $payload);
        } catch (ConnectionException $e) {
            Log::warning('WhatsApp API could not be reached', ['message' => $e->getMessage()]);

            return ['error' => 'WhatsApp could not be reached'];
        }
        if (! $response->successful()) {
            $error = (string) ($response->json('error.error_data.details') ?: $response->json('error.message') ?: 'HTTP '.$response->status());
            Log::error('WhatsApp API error', ['status' => $response->status(), 'code' => $response->json('error.code'), 'error' => $error]);

            return ['error' => mb_substr($error, 0, 191)];
        }

        return (array) $response->json();
    }
}
