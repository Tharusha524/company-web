<?php

namespace App\Services\Ai;

use App\Models\HelpArticle;
use App\Models\Page;
use App\Models\Product;
use App\Models\Service;
use App\Models\SiteSetting;
use App\Support\TextSearch;
use Illuminate\Support\Str;

/**
 * What the website assistant knows: published products, services, prices, FAQs and help
 * guides, in the visitor's language. Used both for the AI prompt and the free FAQ answers.
 */
final class SiteKnowledge
{
    /** @return array<int, array{question: string, answer: string, url: string}> */
    public static function faqs(): array
    {
        $out = [];
        $faq = Page::published()->where('slug', 'faq')->with('sections')->first();
        foreach ($faq?->sections ?? [] as $section) {
            $data = $section->data ?? [];
            foreach ((array) (($section->translations ?? [])[app()->getLocale()] ?? []) as $path => $text) {
                if (is_string($text) && $text !== '' && is_string(data_get($data, $path))) {
                    data_set($data, $path, $text);
                }
            }
            foreach ((array) ($data['items'] ?? []) as $item) {
                if (! empty($item['question']) && ! empty($item['answer'])) {
                    $out[] = ['question' => (string) $item['question'], 'answer' => strip_tags((string) $item['answer']), 'url' => '/faq'];
                }
            }
        }
        foreach (Product::published()->ordered()->get() as $p) {
            foreach ((array) ($p->faqs ?? []) as $item) {
                if (! empty($item['question']) && ! empty($item['answer'])) {
                    $out[] = ['question' => (string) $item['question'], 'answer' => strip_tags((string) $item['answer']), 'url' => "/products/{$p->slug}"];
                }
            }
        }

        return $out;
    }

    /** Short plain-text summary of the company for the AI prompt (kept stable so it caches). */
    public static function context(): string
    {
        $s = SiteSetting::whereIn('key', ['company.name', 'company.tagline', 'contact.phone', 'contact.email', 'contact.address', 'contact.business_hours'])->get()->keyBy('key');
        $v = fn (string $k) => is_array($s[$k]?->value ?? null) ? ($s[$k]->value[app()->getLocale()] ?? $s[$k]->value['en'] ?? '') : (string) ($s[$k]?->value ?? '');

        $lines = ['# Company', "{$v('company.name')} — {$v('company.tagline')}", "Phone: {$v('contact.phone')} · Email: {$v('contact.email')} · Address: {$v('contact.address')}"];
        if ($v('contact.business_hours') !== '') {
            $lines[] = "Business hours: {$v('contact.business_hours')}";
        }

        $lines[] = "\n# Products";
        foreach (Product::published()->ordered()->with('plans')->get() as $p) {
            $lines[] = "## {$p->name} (/products/{$p->slug})";
            $lines[] = trim(($p->tagline ? "{$p->tagline}. " : '').($p->summary ?? ''));
            foreach ((array) ($p->features ?? []) as $f) {
                $lines[] = '- '.($f['title'] ?? '').(! empty($f['text']) ? ': '.$f['text'] : '');
            }
            foreach ($p->plans as $plan) {
                $lines[] = "Price — {$plan->name}: ".($plan->price_label ?: 'contact us').($plan->period ? " ({$plan->period})" : '');
            }
        }

        $lines[] = "\n# Services";
        foreach (Service::published()->ordered()->get() as $sv) {
            $lines[] = "- {$sv->title} (/services/{$sv->slug}): {$sv->summary}";
        }

        $lines[] = "\n# Frequently asked questions";
        foreach (self::faqs() as $f) {
            $lines[] = "Q: {$f['question']}\nA: {$f['answer']}";
        }

        return mb_substr(implode("\n", $lines), 0, 60000);
    }

    /** Help guides that match the question (added to the AI prompt and offered as links). */
    public static function helpFor(string $question, int $limit = 3): array
    {
        $words = trim(preg_replace('/[^\p{L}\p{N}\s]+/u', ' ', $question) ?? '');
        if (mb_strlen($words) < 3) {
            return [];
        }

        return HelpArticle::published()
            ->tap(fn ($q) => TextSearch::apply($q, ['title', 'summary', 'body'], Str::limit($words, 60, '')))
            ->limit($limit)->get()
            ->map(fn (HelpArticle $a) => ['title' => (string) $a->title, 'url' => "/help/{$a->slug}", 'text' => Str::limit(strip_tags((string) $a->body), 1500)])
            ->all();
    }

    /** Free answer without AI: the FAQ whose words best match the question. */
    public static function bestFaq(string $question): ?array
    {
        $tokens = self::tokens($question);
        if ($tokens === []) {
            return null;
        }
        $best = null;
        $bestScore = 0.0;
        foreach (self::faqs() as $f) {
            $q = self::tokens($f['question']);
            $a = self::tokens($f['answer']);
            $score = count(array_intersect($tokens, $q)) * 2 + count(array_intersect($tokens, $a)) * 0.5;
            $score /= max(1, count($tokens));
            if ($score > $bestScore) {
                [$best, $bestScore] = [$f, $score];
            }
        }

        return $bestScore >= 0.6 ? $best : null;
    }

    /** @return array<int, string> */
    private static function tokens(string $text): array
    {
        $stop = ['the', 'a', 'an', 'is', 'are', 'do', 'does', 'you', 'your', 'we', 'our', 'i', 'my', 'to', 'of', 'for', 'and', 'or', 'in', 'on', 'it', 'can', 'how', 'what', 'with', 'be', 'this', 'that', 'have', 'has', 'me', 'us', 'please'];
        $words = preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($text)) ?: [];

        return array_values(array_unique(array_filter($words, fn ($w) => mb_strlen($w) > 2 && ! in_array($w, $stop, true))));
    }
}
