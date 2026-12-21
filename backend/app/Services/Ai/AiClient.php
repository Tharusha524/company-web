<?php

namespace App\Services\Ai;

use Anthropic\Client;
use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIStatusException;
use Anthropic\Core\Exceptions\RateLimitException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * The one place the website talks to an AI service: Claude (ANTHROPIC_API_KEY) or Google
 * Gemini (GEMINI_API_KEY). Switched off (returns null) until a key is set in .env — every
 * feature then falls back to its free version. AI_PROVIDER picks one when both are set.
 * Bound in the container so tests can swap in a fake.
 */
class AiClient
{
    public function isConfigured(): bool
    {
        return $this->provider() !== null;
    }

    /** "claude", "gemini" or null when no key is set. */
    public function provider(): ?string
    {
        $claude = filled(config('services.anthropic.key'));
        $gemini = filled(config('services.gemini.key'));

        return match (config('services.ai.provider')) {
            'claude' => $claude ? 'claude' : null,
            'gemini' => $gemini ? 'gemini' : null,
            default => $claude ? 'claude' : ($gemini ? 'gemini' : null),
        };
    }

    /** Human-readable name of the connected service, for the admin. */
    public function label(): ?string
    {
        return match ($this->provider()) {
            'claude' => 'Claude ('.config('services.anthropic.model').')',
            'gemini' => 'Google Gemini ('.config('services.gemini.model').')',
            default => null,
        };
    }

    /**
     * @param  array<int, array{role: 'user'|'assistant', content: string}>  $messages
     * @return string|null the reply text, or null when AI is off or the call failed
     */
    public function complete(string $system, array $messages, int $maxTokens = 1024, string $effort = 'low'): ?string
    {
        return match ($this->provider()) {
            'claude' => $this->claude($system, $messages, $maxTokens, $effort),
            'gemini' => $this->gemini($system, $messages, $maxTokens),
            default => null,
        };
    }

    /** @param array<int, array{role: string, content: string}> $messages */
    private function claude(string $system, array $messages, int $maxTokens, string $effort): ?string
    {
        try {
            $client = new Client(apiKey: (string) config('services.anthropic.key'));
            $message = $client->messages->create(
                maxTokens: $maxTokens,
                messages: $messages,
                model: (string) config('services.anthropic.model', 'claude-haiku-5-5'),
                // The stable instructions are cached, so repeated chats cost less.
                system: [['type' => 'text', 'text' => $system, 'cacheControl' => ['type' => 'ephemeral']]],
                outputConfig: ['effort' => $effort],
                requestOptions: ['timeout' => 45, 'maxRetries' => 1],
            );

            if ($message->stopReason === 'refusal') {
                return null;
            }
            $text = '';
            foreach ($message->content as $block) {
                if ($block->type === 'text') {
                    $text .= $block->text;
                }
            }

            return trim($text) !== '' ? trim($text) : null;
        } catch (RateLimitException $e) {
            Log::warning('Claude API rate limit reached', ['message' => $e->getMessage()]);
        } catch (APIStatusException $e) {
            Log::error('Claude API error', ['status' => $e->status ?? null, 'type' => $e->type?->value ?? null]);
        } catch (APIConnectionException $e) {
            Log::warning('Claude API could not be reached', ['message' => $e->getMessage()]);
        }

        return null;
    }

    /** @param array<int, array{role: string, content: string}> $messages */
    private function gemini(string $system, array $messages, int $maxTokens): ?string
    {
        $model = (string) config('services.gemini.model', 'gemini-flash-lite-latest');
        $contents = array_map(fn (array $m) => [
            'role' => $m['role'] === 'assistant' ? 'model' : 'user',
            'parts' => [['text' => $m['content']]],
        ], $messages);

        try {
            $response = Http::withHeaders(['x-goog-api-key' => (string) config('services.gemini.key')])
                ->acceptJson()
                ->timeout(45)
                ->retry(2, 1000, fn ($e) => $e instanceof ConnectionException || in_array($e->response?->status(), [429, 500, 503], true), throw: false)
                ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent", [
                    'systemInstruction' => ['parts' => [['text' => $system]]],
                    'contents' => $contents,
                    // Newer Gemini models "think" before answering and that counts towards the
                    // output limit, so allow extra room beyond the visible answer.
                    'generationConfig' => ['maxOutputTokens' => $maxTokens + 2048],
                ]);
        } catch (ConnectionException $e) {
            Log::warning('Gemini API could not be reached', ['message' => $e->getMessage()]);

            return null;
        }

        if (! $response->successful()) {
            Log::error('Gemini API error', ['status' => $response->status(), 'error' => $response->json('error.status')]);

            return null;
        }
        if ($response->json('promptFeedback.blockReason')) {
            return null;
        }
        $candidate = $response->json('candidates.0') ?? [];
        if (in_array($candidate['finishReason'] ?? '', ['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT', 'SPII'], true)) {
            return null;
        }
        $text = '';
        foreach ($candidate['content']['parts'] ?? [] as $part) {
            if (empty($part['thought']) && isset($part['text'])) {
                $text .= $part['text'];
            }
        }

        return trim($text) !== '' ? trim($text) : null;
    }
}
