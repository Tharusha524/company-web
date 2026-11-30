<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Services\Translations\TranslationCatalog;
use App\Support\ActivityLogger;
use App\Support\ContentCache;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Sinhala and Tamil translations of all website content, side by side with English. */
class TranslationsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('pages.manage');
        $f = $request->validate([
            'area' => ['required', Rule::in(array_keys(TranslationCatalog::AREAS))],
            'locale' => ['required', Rule::in(TranslationCatalog::LOCALES)],
        ]);
        $entries = TranslationCatalog::entries($f['area'], $f['locale']);

        return response()->json([
            'data' => $entries,
            'meta' => [
                'areas' => TranslationCatalog::AREAS,
                'done' => count(array_filter($entries, fn ($e) => $e['value'] !== '')),
                'total' => count($entries),
            ],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        Gate::authorize('pages.manage');
        $data = $request->validate([
            'locale' => ['required', Rule::in(TranslationCatalog::LOCALES)],
            'values' => ['required', 'array', 'max:500'],
            'values.*' => ['nullable', 'string', 'max:100000'],
        ]);

        $count = TranslationCatalog::save($data['locale'], $data['values']);
        ContentCache::flush();
        ActivityLogger::log('translations_updated', null, "Translations saved ({$data['locale']})", ['count' => $count]);

        return response()->json(['data' => ['saved' => $count]]);
    }
}
