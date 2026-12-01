<?php

namespace App\Services\Ai;

use Anthropic\Client;
use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIStatusException;
use Anthropic\Core\Exceptions\RateLimitException;
use Illuminate\Support\Facades\Log;

/**
 * The one place the website talks to the Claude API. Switched off (returns null) until
 * ANTHROPIC_API_KEY is set in .env — every feature then falls back to its free version.
 * Bound in the container so tests can swap in a fake.
 */
class AiClient
{
    public function isConfigured(): bool
    {
        return filled(config('services.anthropic.key'));
    }

    /**
     * @param  array<int, array{role: 'user'|'assistant', content: string}>  $messages
     * @return string|null the reply text, or null when AI is off or the call failed
     */
    public function complete(string $system, array $messages, int $maxTokens = 1024, string $effort = 'low'): ?string
    {
        if (! $this->isConfigured()) {
            return null;
        }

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
}
