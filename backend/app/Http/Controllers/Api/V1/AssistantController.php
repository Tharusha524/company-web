<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use App\Services\Ai\AiClient;
use App\Services\Ai\CompanyDocuments;
use App\Services\Ai\ReplyLanguage;
use App\Services\Ai\SiteKnowledge;
use App\Support\ContentCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Website chat assistant. With an API key it answers with AI from the website's own
 * content; without one (or if the AI call fails) it answers from the FAQs for free.
 */
class AssistantController extends Controller
{
    private const LANG = ['en' => 'English', 'si' => 'Sinhala', 'ta' => 'Tamil'];

    public function __invoke(Request $request, AiClient $ai, CompanyDocuments $documents): JsonResponse
    {
        abort_if(SiteSetting::where('key', 'assistant.enabled')->first()?->value === false, 404);

        $data = $request->validate([
            'messages' => ['required', 'array', 'min:1', 'max:12'],
            'messages.*.role' => ['required', 'in:user,assistant'],
            'messages.*.content' => ['required', 'string', 'max:1000'],
            // Agent mode reads the answer aloud.
            'voice' => ['sometimes', 'boolean'],
        ]);
        $messages = array_map(fn ($m) => ['role' => $m['role'], 'content' => trim(strip_tags($m['content']))], $data['messages']);
        $last = end($messages);
        abort_unless($last['role'] === 'user', 422, 'The last message must be from the visitor.');

        // A daily cap per visitor keeps AI costs predictable.
        $daily = 'assistant-day:'.$request->ip();
        $aiAllowed = $ai->isConfigured() && ! RateLimiter::tooManyAttempts($daily, 40);
        $help = SiteKnowledge::helpFor($last['content']);
        $links = array_map(fn ($h) => ['title' => $h['title'], 'url' => $h['url']], $help);

        if ($aiAllowed) {
            RateLimiter::hit($daily, 86400);
            $locale = app()->getLocale();
            $context = Cache::remember("assistant-context:{$locale}:".ContentCache::version(), 600, fn () => SiteKnowledge::context());
            $system = <<<PROMPT
                You are the friendly website assistant of DIO Solutions, a Sri Lankan software company.
                Answer questions about DIO's products, services, prices and support using only the information below.
                Keep answers short (2–5 sentences), clear and in plain words.
                Language: reply in the language of the visitor's last message. If it contains Sinhala letters, reply in Sinhala; if it contains Tamil letters, reply in Tamil (even when English words are mixed in). Otherwise reply in {$this->lang($locale)}. Keep product names in English.
                If you do not know, or the visitor needs a quote, a demo, or account-specific help, say so and suggest booking a free demo (/book-a-demo), calling or messaging the team.
                Never invent prices, features, discounts or promises that are not written below. Do not discuss unrelated topics.
                You can mention website pages by their path, like /products/erp.

                {$context}
                PROMPT;
            // Private PDFs: the parts that match this question (and the one before, for follow-ups).
            $asked = implode(' ', array_slice(array_column(array_filter($messages, fn ($m) => $m['role'] === 'user'), 'content'), -2));
            $system .= $documents->promptFor($asked);
            if ($help) {
                $messages[count($messages) - 1]['content'] .= "\n\n(Possibly relevant help guides:\n".implode("\n", array_map(fn ($h) => "{$h['title']} ({$h['url']}): {$h['text']}", $help)).')';
            }
            if ($request->boolean('voice')) {
                $system .= "\n\nYour answer will be read aloud by a voice: use 1–3 short spoken sentences, no lists, no formatting and no web addresses (the screen shows the links).";
            }
            $reply = $ai->complete($system.ReplyLanguage::rule($last['content']), $messages, 600, 'low');
            if ($reply !== null) {
                return response()->json(['data' => ['reply' => $reply, 'mode' => 'ai', 'links' => $links]]);
            }
        }

        // Free answers: best matching FAQ, otherwise point to help and people.
        $faq = SiteKnowledge::bestFaq($last['content']);
        if ($faq) {
            return response()->json(['data' => ['reply' => $faq['answer'], 'mode' => 'faq', 'links' => array_values(array_unique([...$links, ['title' => 'More answers', 'url' => $faq['url']]], SORT_REGULAR))]]);
        }

        return response()->json(['data' => [
            'reply' => $links
                ? 'These guides may help. If not, our team is happy to help you directly.'
                : 'I could not find an answer to that. Our team will gladly help — you can book a free demo, call us or send a WhatsApp message.',
            'mode' => 'faq',
            'links' => $links ?: [['title' => 'Book a free demo', 'url' => '/book-a-demo'], ['title' => 'Contact us', 'url' => '/contact']],
        ]]);
    }

    private function lang(string $locale): string
    {
        return self::LANG[$locale] ?? 'English';
    }
}
