<?php

namespace Database\Seeders;

use App\Models\Page;
use App\Models\TeamMember;
use Illuminate\Database\Seeder;

/**
 * About, FAQ and legal pages as structured CMS pages — all created as DRAFTS.
 *
 * About/FAQ text is draft copy based only on facts the company has confirmed
 * (products, on-site visits, development, training, after-sales support).
 * Legal pages contain clearly marked placeholders: the company must supply or
 * review the final legal text before publishing. Admin edits are never overwritten.
 */
class CompanyPagesSeeder extends Seeder
{
    public function run(): void
    {
        $this->page('about', 'About', 'about', 'DIO Solutions builds and supports business software for supermarkets, retail shops, gyms and growing companies.', [
            ['rich_text', ['eyebrow' => 'Who we are', 'title' => 'Software built around how your business works', 'html' => '<p>DIO Solutions helps businesses digitalize their daily operations with connected software: ERP, point-of-sale systems for supermarkets and retail, payroll, gym management and BizOS for daily KPIs.</p><p>Every project starts with our team visiting your business to understand your real requirements. We then develop and customize the system, train your staff, hand it over and stay with you with after-sales support.</p><p>[ADD APPROVED COMPANY STORY — founding year, milestones and team size]</p>']],
            ['cards', ['eyebrow' => 'Purpose', 'title' => 'Mission and vision', 'items' => [
                ['icon' => 'Sparkles', 'title' => 'Our mission', 'text' => '[ADD APPROVED MISSION STATEMENT]'],
                ['icon' => 'ChartLine', 'title' => 'Our vision', 'text' => '[ADD APPROVED VISION STATEMENT]'],
            ]]],
            ['cards', ['eyebrow' => 'How we work', 'title' => 'What you can expect from us', 'items' => [
                ['icon' => 'MapPin', 'title' => 'We come to you', 'text' => 'Our team visits your business to understand how you really work.'],
                ['icon' => 'Code', 'title' => 'Built to fit', 'text' => 'We develop and customize the system around your requirements.'],
                ['icon' => 'GraduationCap', 'title' => 'Trained team', 'text' => 'We train your staff and hand over the system with confidence.'],
                ['icon' => 'LifeBuoy', 'title' => 'Ongoing support', 'text' => 'After handover we stay with you for fixes, questions and updates.'],
            ]]],
            ['team', ['eyebrow' => 'Leadership', 'title' => 'The people behind DIO']],
        ]);

        $this->page('faq', 'Frequently asked questions', 'default', 'Answers to common questions about DIO Solutions software and services.', [
            ['faq', ['items' => [
                ['question' => 'Do you visit our business before starting?', 'answer' => 'Yes. Our team visits your business to understand how you work and to gather your real requirements before the system is built or configured.'],
                ['question' => 'Can the system be customized for our business?', 'answer' => 'Yes. We develop and adapt the system to match the requirements we gathered together with you.'],
                ['question' => 'Do you train our staff?', 'answer' => 'Yes. After development, our team trains your staff and hands over the system so they can use it with confidence.'],
                ['question' => 'Do you provide support after handover?', 'answer' => 'Yes. After handover, our team stays with you to fix issues, answer questions and keep your system up to date.'],
                ['question' => 'Which products do you offer?', 'answer' => 'We offer an ERP system, a supermarket POS with checkout, a retail POS with a mobile app, BizOS for daily KPIs, a payroll system and a gym management system.'],
                ['question' => 'How do we get a price?', 'answer' => 'Use the Request a quote page or call us. We will contact you to understand your needs and prepare a proposal.'],
            ]]],
        ]);

        foreach ([
            ['privacy-policy', 'Privacy policy', 'How DIO Solutions collects, uses and protects personal information.'],
            ['terms', 'Terms of use', 'Terms for using the DIO Solutions website.'],
            ['cookie-policy', 'Cookie policy', 'How the DIO Solutions website uses cookies.'],
        ] as [$slug, $title, $excerpt]) {
            $this->page($slug, $title, 'legal', $excerpt, [
                ['rich_text', ['html' => '<p>[ADD APPROVED '.strtoupper($title).' TEXT — this page must be written or reviewed by DIO Solutions before it is published.]</p>']],
            ]);
        }

        TeamMember::firstOrCreate(['name' => 'Vishmi Sandamali'], [
            'role' => ['en' => 'Managing Director'],
            'is_leadership' => true,
            'is_visible' => false, // shown after a photo and biography are approved
            'sort_order' => 1,
        ]);
    }

    /** @param array<int, array{0: string, 1: array<string, mixed>}> $sections */
    private function page(string $slug, string $title, string $template, string $excerpt, array $sections): void
    {
        $page = Page::firstOrCreate(['slug' => $slug], [
            'title' => ['en' => $title],
            'template' => $template,
            'excerpt' => ['en' => $excerpt],
            'is_system' => true,
            'status' => Page::STATUS_DRAFT,
        ]);

        if ($page->sections()->exists()) {
            return;
        }

        foreach ($sections as $i => [$type, $data]) {
            $page->sections()->create(['type' => $type, 'data' => $data, 'sort_order' => $i + 1]);
        }
    }
}
