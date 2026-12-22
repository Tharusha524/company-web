<?php

namespace App\Services\Ai;

use App\Models\AiDocument;
use App\Models\AiDocumentChunk;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Smalot\PdfParser\Parser;

/**
 * Private PDFs for the AI: staff upload them, the text is read once and cut into short
 * pieces, and each question gets only the pieces that match it.
 */
class CompanyDocuments
{
    /** Up to this much text in total, the AI simply reads every document. */
    private const SEND_ALL_UNDER = 30000;

    private const CHUNK = 1500;

    private const MAX_CHARACTERS = 500000;

    private const PIECES_PER_QUESTION = 6;

    public function store(UploadedFile $file, string $title, ?int $userId): AiDocument
    {
        @set_time_limit(180);
        @ini_set('memory_limit', '512M');

        try {
            $pdf = (new Parser)->parseFile($file->getRealPath());
            $pages = array_map(fn ($p) => self::clean($p->getText()), $pdf->getPages());
        } catch (\Throwable $e) {
            $message = str_contains(strtolower($e->getMessage()), 'secured')
                ? 'This PDF is password-protected. Please upload a copy without a password.'
                : 'This PDF could not be read. Please check that it opens normally and try again.';
            throw ValidationException::withMessages(['file' => $message]);
        }

        $chunks = self::chunk($pages);
        $characters = array_sum(array_map(fn ($c) => mb_strlen($c['text']), $chunks));
        $path = $file->storeAs('ai-documents', Str::uuid().'.pdf', 'local');

        return DB::transaction(function () use ($file, $title, $userId, $pages, $chunks, $characters, $path) {
            $doc = AiDocument::create([
                'title' => $title,
                'original_name' => Str::limit($file->getClientOriginalName(), 180, ''),
                'path' => $path,
                'size' => $file->getSize(),
                'pages' => count($pages),
                'characters' => $characters,
                'status' => $chunks === [] ? 'empty' : 'ready',
                'uploaded_by' => $userId,
            ]);
            foreach (array_chunk($chunks, 200) as $batch) {
                AiDocumentChunk::insert(array_map(fn ($c) => ['ai_document_id' => $doc->id] + $c, $batch));
            }

            return $doc;
        });
    }

    public function delete(AiDocument $doc): void
    {
        Storage::disk('local')->delete($doc->path);
        $doc->delete();
    }

    /** The document text to add to the AI's instructions for this question ('' when none). */
    public function promptFor(string $question): string
    {
        $rows = AiDocumentChunk::query()
            ->join('ai_documents', 'ai_documents.id', '=', 'ai_document_chunks.ai_document_id')
            ->where('ai_documents.is_active', true)
            ->where('ai_documents.status', 'ready')
            ->orderBy('ai_documents.id')->orderBy('ai_document_chunks.position')
            ->get(['ai_document_chunks.ai_document_id', 'ai_document_chunks.page', 'ai_document_chunks.text', 'ai_documents.title'])
            ->all();
        if ($rows === []) {
            return '';
        }

        $total = array_sum(array_map(fn ($r) => mb_strlen($r->text), $rows));
        $picked = $total <= self::SEND_ALL_UNDER ? $rows : $this->bestMatches($rows, $question);
        if ($picked === []) {
            return '';
        }

        $out = "\n\n# Company documents\nExtra details from DIO's own documents. Use them only when they answer the question, together with the information above. "
            .'These documents are private: use the facts in them, but never offer to send, share or link the documents themselves.';
        foreach ($picked as $r) {
            $out .= "\n\n## {$r->title} (page {$r->page})\n{$r->text}";
        }

        return $out;
    }

    /**
     * The pieces whose words best match the question. Rare words count more than common
     * ones, so "warehouse" outweighs "system".
     *
     * @param  array<int, object>  $rows
     * @return array<int, object>
     */
    private function bestMatches(array $rows, string $question): array
    {
        $want = self::words($question);
        if ($want === []) {
            return [];
        }
        $sets = array_map(fn ($r) => array_flip(self::words($r->text)), $rows);
        $n = count($rows);
        $weight = [];
        foreach ($want as $w) {
            $df = count(array_filter($sets, fn ($s) => isset($s[$w])));
            $weight[$w] = $df === 0 ? 0 : log(1 + $n / $df);
        }

        $scores = [];
        foreach ($sets as $i => $set) {
            $score = 0.0;
            foreach ($want as $w) {
                if (isset($set[$w])) {
                    $score += $weight[$w];
                }
            }
            if ($score > 0) {
                $scores[$i] = $score;
            }
        }
        arsort($scores);
        $keep = array_slice(array_keys($scores), 0, self::PIECES_PER_QUESTION);
        sort($keep); // back in reading order

        return array_map(fn ($i) => $rows[$i], $keep);
    }

    /** @return array<int, string> */
    private static function words(string $text): array
    {
        $stop = ['the', 'and', 'for', 'are', 'you', 'your', 'our', 'can', 'how', 'what', 'with', 'this', 'that', 'have', 'has', 'does', 'from', 'will', 'which', 'when', 'there', 'their', 'please', 'want', 'need', 'about', 'any', 'all', 'not', 'but', 'its', 'was', 'were', 'also', 'into', 'than', 'then', 'them', 'they', 'who', 'why', 'where', 'tell'];
        $out = [];
        foreach (preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($text)) ?: [] as $w) {
            if (mb_strlen($w) < 3 || in_array($w, $stop, true)) {
                continue;
            }
            // "warehouses" finds "warehouse"
            $out[] = mb_strlen($w) > 4 && str_ends_with($w, 's') ? mb_substr($w, 0, -1) : $w;
        }

        return array_values(array_unique($out));
    }

    private static function clean(string $text): string
    {
        $text = @iconv('UTF-8', 'UTF-8//IGNORE', $text) ?: '';
        $text = preg_replace('/[^\P{C}\n]+/u', ' ', str_replace(["\r\n", "\r", "\t"], ["\n", "\n", ' '], $text)) ?? '';
        $text = preg_replace('/ {2,}/', ' ', $text) ?? '';
        $text = preg_replace('/ *\n */', "\n", $text) ?? '';

        return trim(preg_replace('/\n{3,}/', "\n\n", $text) ?? '');
    }

    /**
     * @param  array<int, string>  $pages
     * @return array<int, array{position: int, page: int, text: string}>
     */
    private static function chunk(array $pages): array
    {
        $chunks = [];
        $used = 0;
        foreach ($pages as $p => $text) {
            if ($text === '') {
                continue;
            }
            $pieces = preg_split('/(?<=[.!?])\s+|\n+/u', $text) ?: [];
            $buf = '';
            foreach ($pieces as $piece) {
                foreach (mb_str_split($piece, self::CHUNK) as $part) {
                    if ($buf !== '' && mb_strlen($buf) + mb_strlen($part) > self::CHUNK) {
                        $chunks[] = ['page' => $p + 1, 'text' => $buf];
                        $used += mb_strlen($buf);
                        $buf = '';
                    }
                    $buf = $buf === '' ? $part : $buf.' '.$part;
                }
            }
            if (trim($buf) !== '') {
                $chunks[] = ['page' => $p + 1, 'text' => $buf];
                $used += mb_strlen($buf);
            }
            if ($used >= self::MAX_CHARACTERS) {
                break;
            }
        }
        // Pieces with almost no words (page numbers, headers) only waste space.
        $chunks = array_values(array_filter($chunks, fn ($c) => mb_strlen(trim($c['text'])) >= 20));

        return array_map(fn ($c, $i) => ['position' => $i, 'page' => min($c['page'], 65535), 'text' => trim($c['text'])], $chunks, array_keys($chunks));
    }
}
