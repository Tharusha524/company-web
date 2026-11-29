<?php

namespace App\Services\Submissions;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Stores CVs and quote attachments on the PRIVATE disk with random names.
 * The real content type (from the file bytes) must match the extension.
 */
final class PrivateFileStore
{
    /** extension => real MIME types accepted for it (libmagic versions report DOCX/DOC differently) */
    public const DOCUMENTS = [
        'pdf' => ['application/pdf'],
        'doc' => ['application/msword', 'application/CDFV2', 'application/x-ole-storage', 'application/vnd.ms-office'],
        'docx' => ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'application/octet-stream'],
    ];

    public const ATTACHMENTS = self::DOCUMENTS + [
        'xlsx' => ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip', 'application/octet-stream'],
        'jpg' => ['image/jpeg'],
        'jpeg' => ['image/jpeg'],
        'png' => ['image/png'],
    ];

    /**
     * @param  array<string, array<int, string>>  $allowed
     * @return array{path: string, original_name: string, mime: string, size: int}
     */
    public static function store(UploadedFile $file, string $directory, array $allowed): array
    {
        $extension = Str::lower($file->getClientOriginalExtension());
        $mime = (string) (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());

        if (! isset($allowed[$extension]) || ! in_array($mime, $allowed[$extension], true)) {
            throw new RuntimeException('The file type is not allowed.');
        }

        // ZIP-based Office files must really contain an Office document, not an arbitrary archive.
        if (in_array($extension, ['docx', 'xlsx'], true) && ! self::looksLikeOfficeZip($file->getRealPath())) {
            throw new RuntimeException('The file type is not allowed.');
        }

        $path = $file->storeAs(
            trim($directory, '/').'/'.now()->format('Y/m'),
            Str::lower(Str::random(40)).'.'.$extension,
            'local',
        );

        if ($path === false) {
            throw new RuntimeException('The file could not be saved.');
        }

        return [
            'path' => $path,
            'original_name' => Str::limit(basename($file->getClientOriginalName()), 250, ''),
            'mime' => $mime,
            'size' => (int) $file->getSize(),
        ];
    }

    public static function delete(?string $path): void
    {
        if ($path) {
            Storage::disk('local')->delete($path);
        }
    }

    private static function looksLikeOfficeZip(string $path): bool
    {
        $zip = new \ZipArchive;
        if ($zip->open($path) !== true) {
            return false;
        }
        $ok = $zip->locateName('[Content_Types].xml') !== false;
        $zip->close();

        return $ok;
    }
}
