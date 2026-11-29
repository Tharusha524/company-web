<?php

namespace Database\Seeders;

use App\Models\Page;
use Illuminate\Database\Seeder;

/**
 * The homepage as a CMS page with structured sections (no raw HTML).
 * Text is DRAFT copy, created as "draft" until approved in the admin panel.
 */
class HomePageSeeder extends Seeder
{
    public function run(): void
    {
        $page = Page::firstOrCreate(['slug' => 'home'], [
            'title' => ['en' => 'Home'],
            'template' => 'home',
            'is_system' => true,
            'status' => Page::STATUS_DRAFT,
            'seo_title' => ['en' => 'DIO Solutions — Digitalize Your Industry Operations'],
            'seo_description' => ['en' => 'ERP, POS, payroll, gym management and daily KPI software for supermarkets, retail shops, gyms and growing companies.'],
        ]);

        if ($page->sections()->exists()) {
            return; // never overwrite admin edits
        }

        $sections = [
            ['hero', [
                'eyebrow' => 'ERP · POS · Payroll · KPIs',
                'headline_start' => 'Digitalize your',
                'headline_highlight' => 'industry operations',
                'text' => 'Connected software for supermarkets, retail, gyms and growing companies — so every sale, shift and number is in one place.',
                'primary_cta' => ['label' => 'Explore products', 'url' => '/products'],
                'secondary_cta' => ['label' => 'Talk to our team', 'url' => '/contact'],
            ]],
            ['products', [
                'eyebrow' => 'Product suite',
                'title' => 'Six systems. One connected business.',
            ]],
            ['industries', [
                'eyebrow' => 'Industries',
                'title' => 'Made for counters, floors and offices',
            ]],
            ['process', [
                'eyebrow' => 'How we work',
                'title' => 'A clear path from first visit to go-live',
            ]],
            ['reasons', [
                'eyebrow' => 'Why DIO',
                'title' => 'Technology that fits your business',
                'items' => [
                    ['icon' => 'Layers', 'title' => 'One connected product family', 'text' => 'POS, ERP, payroll and KPIs designed to work together.'],
                    ['icon' => 'Workflow', 'title' => 'Built around daily operations', 'text' => 'Software shaped by how counters, offices and teams really work.'],
                    ['icon' => 'Headset', 'title' => 'One team, start to finish', 'text' => 'The same team visits you, builds your system, trains your staff and supports you after.'],
                    ['icon' => 'ShieldCheck', 'title' => 'Secure by design', 'text' => 'Role-based access and careful handling of your business data.'],
                ],
            ]],
            ['cta', [
                'title' => 'Let’s talk about your business',
                'text' => 'Our team will visit you, understand your needs and recommend the right system.',
                'button' => ['label' => 'Book a free demo', 'url' => '/request-a-quote'],
            ]],
        ];

        foreach ($sections as $i => [$type, $data]) {
            $page->sections()->create(['type' => $type, 'data' => $data, 'sort_order' => $i + 1]);
        }
    }
}
