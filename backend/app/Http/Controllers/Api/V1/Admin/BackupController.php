<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\Backup\DatabaseDumper;
use App\Support\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use ZipArchive;

/**
 * One-click backups for hosting without a terminal. A backup holds all personal data,
 * so it needs the backups.manage permission AND the user's password every time.
 */
class BackupController extends Controller
{
    public function download(Request $request, string $kind): BinaryFileResponse
    {
        Gate::authorize('backups.manage');
        $request->validate(['password' => ['required', 'string']]);
        if (! Hash::check($request->string('password'), $request->user()->password)) {
            throw ValidationException::withMessages(['password' => 'The password is not correct.']);
        }

        @set_time_limit(300);
        $dir = storage_path('app/private/backups');
        if (! is_dir($dir)) {
            mkdir($dir, 0750, true);
        }
        $stamp = now()->format('Y-m-d-His');

        if ($kind === 'database') {
            $path = "{$dir}/dio-database-{$stamp}.sql.gz";
            DatabaseDumper::dump($path);
        } else {
            $path = "{$dir}/dio-files-{$stamp}.zip";
            $this->zipFiles($path);
        }

        ActivityLogger::log('backup_downloaded', null, ucfirst($kind).' backup downloaded', ['kind' => $kind, 'bytes' => filesize($path)]);

        return response()->download($path, basename($path), ['Cache-Control' => 'no-store'])->deleteFileAfterSend();
    }

    /** Uploaded photos/files (public) and private files (CVs, attachments, documents). */
    private function zipFiles(string $zipPath): void
    {
        $zip = new ZipArchive;
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            abort(500, 'Could not create the backup file.');
        }
        $zip->addFromString('README.txt', "DIO website files backup.\nRestore: upload the 'public' folder to backend/storage/app/public and 'private' to backend/storage/app/private.\n");

        foreach (['public' => storage_path('app/public'), 'private' => storage_path('app/private')] as $prefix => $root) {
            if (! is_dir($root)) {
                continue;
            }
            $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($root, \FilesystemIterator::SKIP_DOTS));
            foreach ($files as $file) {
                $relative = str_replace('\\', '/', substr($file->getPathname(), strlen($root) + 1));
                // Never put older backups inside a new backup.
                if ($file->isFile() && ! str_starts_with($relative, 'backups/') && $relative !== '.gitignore') {
                    $zip->addFile($file->getPathname(), "{$prefix}/{$relative}");
                }
            }
        }
        $zip->close();
    }
}
