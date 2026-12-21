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
            // WhatsApp chat button (number: contact.whatsapp, or contact.phone when empty)
            ['whatsapp', 'whatsapp.enabled', true, true],
            ['whatsapp', 'whatsapp.message', ['en' => 'Hello DIO Solutions, I would like to know more about your systems.'], true],
            // SMS alerts to staff for new leads (provider keys live in .env)
            ['sms', 'sms.enabled', false, false],
            ['sms', 'sms.recipients', [], false],
            // Automatic "we received it" emails (empty = built-in wording)
            ['emails', 'emails.reply_message', ['en' => ''], false],
            ['emails', 'emails.reply_application', ['en' => ''], false],
            // Cookieless visitor statistics and the cookie notice
            ['analytics', 'analytics.enabled', true, true],
            ['cookies', 'cookies.banner', true, true],
            // Add "Careers" to the top menu automatically while jobs are open
            ['menus', 'menus.auto_careers', true, true],
            // Add "Agent mode" (3D voice agent) to the top menu while the assistant is on
            ['menus', 'menus.auto_agent', true, true],
            // Customer portal: bank transfer details on invoices, support ticket emails
            ['payments', 'payments.bank_details', ['en' => ''], false],
            ['notifications', 'notifications.support_recipients', [], false],
            // Website chat assistant (AI when ANTHROPIC_API_KEY is set, free FAQ answers otherwise)
            ['assistant', 'assistant.enabled', true, true],
            // WhatsApp AI bot (works once the WhatsApp and AI keys are in .env)
            ['whatsapp_bot', 'whatsapp_bot.enabled', true, false],
            ['whatsapp_bot', 'whatsapp_bot.handover_message', ['en' => 'Thank you! A member of our team will reply to you here soon.'], false],
            ['assistant', 'assistant.greeting', ['en' => 'Hi! I can answer questions about our systems, prices and support. What would you like to know?'], true],
            // Demo booking calendar (Admin → Settings → Demo booking)
            ['booking', 'booking.enabled', true, true],
            ['booking', 'booking.days', [1, 2, 3, 4, 5], true],
            ['booking', 'booking.start', '09:00', true],
            ['booking', 'booking.end', '17:00', true],
            ['booking', 'booking.slot_minutes', 60, true],
            ['booking', 'booking.min_notice_hours', 24, true],
            ['booking', 'booking.max_days_ahead', 30, true],
            ['booking', 'booking.blocked_dates', [], true],
            // "Which product fits me?" quiz (Admin → Product finder)
            ['quiz', 'quiz.questions', ['en' => [
                ['question' => 'What kind of business do you run?', 'answers' => [
                    ['label' => 'Supermarket or grocery', 'products' => ['supermarket-pos', 'bizos']],
                    ['label' => 'Retail shop', 'products' => ['retail-pos', 'bizos']],
                    ['label' => 'Gym or fitness centre', 'products' => ['gym-management']],
                    ['label' => 'Company or office', 'products' => ['erp', 'payroll']],
                ]],
                ['question' => 'What do you need most right now?', 'answers' => [
                    ['label' => 'Fast billing at the counter', 'products' => ['supermarket-pos', 'retail-pos']],
                    ['label' => 'Stock, purchasing and accounts', 'products' => ['erp']],
                    ['label' => 'Staff salaries and attendance', 'products' => ['payroll']],
                    ['label' => 'Daily sales numbers on my phone', 'products' => ['bizos', 'retail-pos']],
                    ['label' => 'Member check-ins and payments', 'products' => ['gym-management']],
                ]],
                ['question' => 'How many people work in your business?', 'answers' => [
                    ['label' => '1 to 10', 'products' => ['retail-pos', 'bizos']],
                    ['label' => '11 to 50', 'products' => ['supermarket-pos', 'payroll']],
                    ['label' => 'More than 50', 'products' => ['erp', 'payroll']],
                ]],
            ]], true],
            // Calculators. Off until DIO enters real prices and confirms the example time savings.
            ['calculator', 'calculator.price', ['enabled' => false, 'items' => []], false],
            ['calculator', 'calculator.savings', ['enabled' => false, 'hourly_cost' => 500, 'items' => [
                ['label' => 'Preparing salaries', 'product' => 'payroll', 'hours' => 12, 'percent' => 50],
                ['label' => 'Counting and ordering stock', 'product' => 'erp', 'hours' => 20, 'percent' => 50],
                ['label' => 'Daily sales reports', 'product' => 'bizos', 'hours' => 10, 'percent' => 50],
            ]], false],
            // "Recommend a friend" page, newsletter sign-up, Google star rating
            ['referrals', 'referrals.enabled', true, true],
            ['referrals', 'referrals.reward', ['en' => ''], true],
            ['newsletter', 'newsletter.enabled', true, true],
            ['reviews', 'reviews.google_enabled', true, false],
            // Emails before a customer's plan ends; monthly results for management
            ['renewals', 'renewals.enabled', true, false],
            ['renewals', 'renewals.sms', false, false],
            ['reports', 'reports.monthly_enabled', true, false],
            ['reports', 'reports.recipients', [], false],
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
