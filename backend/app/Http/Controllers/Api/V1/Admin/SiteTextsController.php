<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * Website wording that is not part of a product, page or setting: page headings, intros,
 * call-to-action bands, empty states and so on. Only changed texts are stored; anything
 * left empty falls back to the default wording built into the website.
 *
 * Stored in the public setting "site.texts" as {"en": {"products.hero.title": "…"}}.
 */
class SiteTextsController extends Controller
{
    private const KEY = 'site.texts';

    public function index(Request $request): JsonResponse
    {
        Gate::authorize('pages.manage');
        $locale = $this->locale($request);

        return response()->json(['data' => (object) ($this->setting()->value[$locale] ?? [])]);
    }

    private function locale(Request $request): string
    {
        $locale = $request->input('locale', $request->query('locale', 'en'));

        return in_array($locale, ['en', 'si', 'ta'], true) ? $locale : 'en';
    }

    public function update(Request $request): JsonResponse
    {
        Gate::authorize('pages.manage');

        $data = $request->validate([
            'texts' => ['present', 'array', 'max:400'],
            'texts.*' => ['nullable', 'string', 'max:1000'],
        ]);

        $clean = [];
        foreach ($data['texts'] as $key => $value) {
            if (! is_string($key) || ! preg_match('/^[a-z0-9_]+(\.[a-z0-9_]+){1,4}$/', $key) || strlen($key) > 100) {
                continue; // unknown shapes are ignored, never stored
            }
            $value = trim(strip_tags((string) $value));
            if ($value !== '') {
                $clean[$key] = $value;
            }
        }
        ksort($clean);

        $setting = $this->setting();
        $value = is_array($setting->value) ? $setting->value : [];
        $locale = $this->locale($request);
        $before = $value[$locale] ?? [];
        $value[$locale] = $clean;
        $setting->update(['value' => $value]);

        $changed = array_keys(array_diff_assoc($clean, $before) + array_diff_key($before, $clean));
        if ($changed) {
            ActivityLogger::log('settings_updated', null, 'Website texts updated', ['locale' => $locale, 'keys' => array_slice($changed, 0, 50)]);
        }

        return response()->json(['data' => (object) $clean]);
    }

    private function setting(): SiteSetting
    {
        return SiteSetting::firstOrCreate(['key' => self::KEY], ['group' => 'texts', 'value' => ['en' => []], 'is_public' => true]);
    }
}
