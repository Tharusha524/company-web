<?php

namespace App\Support;

use Illuminate\Contracts\Database\Eloquent\Builder;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Downloads a list as a CSV file that opens correctly (and safely) in Excel. */
final class CsvExport
{
    /** @param array<int, string> $columns */
    public static function download(string $name, array $columns, Builder $query): StreamedResponse
    {
        return response()->streamDownload(function () use ($columns, $query) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // so Excel shows Sinhala/Tamil correctly
            fputcsv($out, $columns, escape: '');
            $query->orderBy('id')->chunk(500, function ($rows) use ($out, $columns) {
                foreach ($rows as $row) {
                    // Values that spreadsheet apps could treat as formulas get a leading apostrophe.
                    fputcsv($out, array_map(fn ($c) => preg_replace('/^([=+\-@\t\r])/', "'$1", (string) $row->getAttribute($c)), $columns), escape: '');
                }
            });
            fclose($out);
        }, $name.'-'.now()->format('Y-m-d').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
