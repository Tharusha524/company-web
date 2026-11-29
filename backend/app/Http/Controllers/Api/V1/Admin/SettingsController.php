<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\SiteSetting;
use App\Support\ActivityLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/** Company details, contact channels, SEO defaults, notification recipients and privacy settings. */
class SettingsController extends Controller
{
    /** Editable keys and their validation rules (anything else is ignored). */
    private function rules(): array
    {
        $phone = ['nullable', 'string', 'regex:/^\+?[0-9()\-\s]{7,20}$/'];

        return [
            'company.name' => ['required', 'string', 'max:191'],
            'company.legal_name' => ['nullable', 'string', 'max:191'],
            'company.tagline' => ['required', 'array'],
            'company.tagline.en' => ['required', 'string', 'max:120'],
            'company.managing_director' => ['nullable', 'string', 'max:150'],
            'contact.phone' => $phone,
            'contact.whatsapp' => $phone,
            'contact.email' => ['nullable', 'email', 'max:191'],
            'contact.address' => ['nullable', 'array'],
            'contact.address.en' => ['nullable', 'string', 'max:300'],
            'contact.business_hours' => ['nullable', 'string', 'max:191'],
            'contact.website' => ['nullable', 'url:http,https', 'max:191'],
            'social.links' => ['nullable', 'array', 'max:10'],
            'social.links.*.label' => ['required', 'string', 'max:40'],
            'social.links.*.url' => ['required', 'url:https', 'max:300'],
            'seo.default_title' => ['nullable', 'array'],
            'seo.default_title.en' => ['nullable', 'string', 'max:70'],
            'seo.default_description' => ['nullable', 'array'],
            'seo.default_description.en' => ['nullable', 'string', 'max:170'],
            'seo.google_verification' => ['nullable', 'string', 'max:100', 'regex:/^[A-Za-z0-9_\-]+$/'],
            'seo.bing_verification' => ['nullable', 'string', 'max:100', 'regex:/^[A-Za-z0-9_\-]+$/'],
            'notifications.enquiry_recipients' => ['nullable', 'array', 'max:5'],
            'notifications.enquiry_recipients.*' => ['email', 'max:191'],
            'notifications.application_recipients' => ['nullable', 'array', 'max:5'],
            'notifications.application_recipients.*' => ['email', 'max:191'],
            'privacy.policy_version' => ['required', 'string', 'max:20'],
            'privacy.retention_months_enquiries' => ['required', 'integer', 'min:1', 'max:120'],
            'privacy.retention_months_applications' => ['required', 'integer', 'min:1', 'max:60'],
            'general.timezone' => ['required', 'timezone:all'],
        ];
    }

    public function index(): JsonResponse
    {
        Gate::authorize('settings.manage');

        $keys = array_filter(array_keys($this->rules()), fn ($k) => ! str_contains($k, '.*') && substr_count($k, '.') === 1);

        return response()->json(['data' => SiteSetting::whereIn('key', $keys)->pluck('value', 'key')]);
    }

    public function update(Request $request): JsonResponse
    {
        Gate::authorize('settings.manage');

        // Keys contain dots, so they arrive nested ({"company": {"name": ...}}) and are validated as paths.
        $validated = $request->validate($this->rules());

        $changed = [];
        foreach (array_keys($this->rules()) as $key) {
            if (str_contains($key, '*') || substr_count($key, '.') !== 1) {
                continue;
            }
            $value = data_get($validated, $key);
            $setting = SiteSetting::where('key', $key)->first();
            if (! $setting) {
                continue;
            }
            if ($setting->value !== $value) {
                $setting->update(['value' => $value]);
                $changed[] = $key;
            }
        }

        if ($changed) {
            ActivityLogger::log('settings_updated', null, 'Site settings updated', ['keys' => $changed]);
        }

        return $this->index();
    }
}
