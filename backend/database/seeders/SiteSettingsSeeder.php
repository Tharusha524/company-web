<?php

namespace Database\Seeders;

use App\Models\SiteSetting;
use Illuminate\Database\Seeder;

/**
 * Company details confirmed by DIO Solutions (2026-11-29).
 * Safe for production. Existing values are never overwritten, so admin edits are kept.
 */
class SiteSettingsSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            // group, key, value, public
            ['company', 'company.name', 'DIO Solutions', true],
            ['company', 'company.legal_name', null, true],
            ['company', 'company.tagline', ['en' => 'Digitalize Your Industry Operations'], true],
            ['company', 'company.managing_director', 'Vishmi Sandamali', true],
            ['contact', 'contact.phone', '+94 77 791 2897', true],
            ['contact', 'contact.whatsapp', null, true],
            ['contact', 'contact.email', 'diosolutionssl@gmail.com', true],
            ['contact', 'contact.address', ['en' => 'D/123, Katuwangolla, Minuwangamuwa, Hettimulla'], true],
            ['contact', 'contact.business_hours', null, true],
            ['contact', 'contact.website', 'https://dio.lk', true],
            ['social', 'social.links', [], true],
            ['seo', 'seo.default_title', ['en' => 'DIO Solutions — Digitalize Your Industry Operations'], true],
            ['seo', 'seo.default_description', null, true],
            ['seo', 'seo.google_verification', null, true],
            ['seo', 'seo.bing_verification', null, true],
            ['notifications', 'notifications.enquiry_recipients', ['diosolutionssl@gmail.com'], false],
            ['notifications', 'notifications.application_recipients', ['diosolutionssl@gmail.com'], false],
            ['privacy', 'privacy.policy_version', '1.0', false],
            ['privacy', 'privacy.retention_months_enquiries', 24, false],
            ['privacy', 'privacy.retention_months_applications', 12, false],
            ['general', 'general.timezone', 'Asia/Colombo', false],
            ['general', 'general.locales', ['en'], true],
            // Website wording changed in Admin > Website texts (empty = built-in default)
            ['texts', 'site.texts', ['en' => []], true],
        ];

        foreach ($settings as [$group, $key, $value, $public]) {
            SiteSetting::firstOrCreate(
                ['key' => $key],
                ['group' => $group, 'value' => $value, 'is_public' => $public],
            );
        }
    }
}
