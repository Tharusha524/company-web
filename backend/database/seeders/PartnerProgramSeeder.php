<?php

namespace Database\Seeders;

use App\Models\Form;
use App\Models\Page;
use Illuminate\Database\Seeder;

/**
 * "Become a partner" page (/partners) with its application form, made with the form builder.
 * Safe for production: created once, never overwrites admin edits. The page starts as a
 * draft so the company can review the wording before publishing it.
 */
class PartnerProgramSeeder extends Seeder
{
    public function run(): void
    {
        Form::firstOrCreate(['slug' => 'partner-application'], [
            'name' => 'Partner applications',
            'title' => ['en' => 'Apply to become a partner'],
            'intro' => ['en' => 'Tell us about your business. Our team will contact you to talk about working together.'],
            'submit_label' => ['en' => 'Send application'],
            'success_message' => ['en' => 'Thank you for your interest. Our partnership team will contact you soon.'],
            'notify_emails' => [],
            'creates_lead' => true,
            'is_active' => true,
            'fields' => [
                ['key' => 'name', 'label' => 'Your name', 'type' => 'text', 'required' => true],
                ['key' => 'company', 'label' => 'Company name', 'type' => 'text', 'required' => true],
                ['key' => 'email', 'label' => 'Email', 'type' => 'email', 'required' => true],
                ['key' => 'phone', 'label' => 'Phone', 'type' => 'phone', 'required' => true],
                ['key' => 'city', 'label' => 'City or area', 'type' => 'text', 'required' => true],
                ['key' => 'partner_type', 'label' => 'How would you like to work with us?', 'type' => 'select', 'required' => true,
                    'options' => ['Reseller — sell DIO systems', 'Referral partner — introduce customers', 'Hardware or IT supplier', 'Other']],
                ['key' => 'about', 'label' => 'About your business', 'type' => 'textarea', 'required' => false,
                    'placeholder' => 'Your customers, your area and how long you have been in business.'],
            ],
        ]);

        $page = Page::firstOrCreate(['slug' => 'partners'], [
            'title' => ['en' => 'Become a partner'],
            'template' => 'default',
            'excerpt' => ['en' => 'Grow with DIO Solutions: sell, recommend or support our business software in your area.'],
            'is_system' => false,
            'status' => Page::STATUS_DRAFT,
        ]);
        if ($page->sections()->exists()) {
            return;
        }

        $sections = [
            ['rich_text', ['eyebrow' => 'Partner programme', 'title' => 'Bring better systems to businesses near you', 'html' => '<p>We work with IT shops, hardware suppliers, accountants and consultants who want to offer their customers reliable business software. You introduce or sell DIO systems; our team handles the setup, training and after-sales support.</p>']],
            ['cards', ['eyebrow' => 'Why partner with us', 'title' => 'What you get', 'items' => [
                ['icon' => 'Sparkles', 'title' => 'Proven products', 'text' => 'ERP, POS, payroll, gym management and BizOS — systems already used by Sri Lankan businesses.'],
                ['icon' => 'GraduationCap', 'title' => 'Training for your team', 'text' => 'We show you how the systems work so you can recommend them with confidence.'],
                ['icon' => 'Headset', 'title' => 'We support your customers', 'text' => 'Installation, staff training and after-sales support are handled by DIO.'],
                ['icon' => 'Wallet', 'title' => 'Terms that suit you', 'text' => 'Partner terms are agreed with each partner, depending on how you would like to work with us.'],
            ]]],
            ['form', ['eyebrow' => 'Apply', 'title' => 'Apply to become a partner', 'form' => 'partner-application']],
        ];
        foreach ($sections as $i => [$type, $data]) {
            $page->sections()->create(['type' => $type, 'data' => $data, 'sort_order' => $i + 1]);
        }
    }
}
