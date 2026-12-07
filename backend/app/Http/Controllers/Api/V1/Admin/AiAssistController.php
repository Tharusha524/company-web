<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\Ai\AiClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/** AI writing help in the admin: improve, shorten, write a Google description, translate. */
class AiAssistController extends Controller
{
    private const ACTIONS = [
        'improve' => 'Improve the wording of this text for a professional business website. Keep the meaning, keep it about the same length, use simple clear words.',
        'shorten' => 'Make this text shorter and clearer, about half the length. Keep the key points.',
        'seo' => 'Write a Google search description (maximum 155 characters) for a web page with this content. Plain text only.',
        'translate_si' => 'Translate this text into natural, professional Sinhala (සිංහල) for a business website. Keep product names, brand names and numbers as they are.',
        'translate_ta' => 'Translate this text into natural, professional Tamil (தமிழ்) for a business website. Keep product names, brand names and numbers as they are.',
    ];

    public function status(AiClient $ai): JsonResponse
    {
        return response()->json(['data' => ['configured' => $ai->isConfigured(), 'provider' => $ai->label()]]);
    }

    public function __invoke(Request $request, AiClient $ai): JsonResponse
    {
        $data = $request->validate([
            'action' => ['required', Rule::in(array_keys(self::ACTIONS))],
            'text' => ['required', 'string', 'max:20000'],
            'html' => ['boolean'],
        ]);
        if (! $ai->isConfigured()) {
            throw ValidationException::withMessages(['action' => 'AI writing help is not switched on yet. Add an AI key (GEMINI_API_KEY or ANTHROPIC_API_KEY) to the server’s .env file.']);
        }
        $key = 'ai-assist:'.$request->user()->id;
        if (RateLimiter::tooManyAttempts($key, 60)) {
            throw ValidationException::withMessages(['action' => 'Too many AI requests. Please wait a few minutes.']);
        }
        RateLimiter::hit($key, 3600);

        $format = ($data['html'] ?? false)
            ? 'The text is HTML. Keep every HTML tag exactly as it is and change only the words between tags. Return HTML only.'
            : 'Return only the new text, with no quotes, notes or explanations.';
        $result = $ai->complete(
            'You help staff of DIO Solutions (a Sri Lankan business software company) write website content. '.self::ACTIONS[$data['action']].' '.$format,
            [['role' => 'user', 'content' => $data['text']]],
            4000,
            'low',
        );
        if ($result === null) {
            throw ValidationException::withMessages(['action' => 'The AI could not answer right now. Please try again.']);
        }

        return response()->json(['data' => ['text' => ($data['html'] ?? false) ? clean($result, 'cms') : strip_tags($result)]]);
    }
}
