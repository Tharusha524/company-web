<?php

namespace Database\Seeders;

use App\Models\Service;
use Illuminate\Database\Seeder;

/**
 * DIO services as described by the company (2026-11-29):
 * on-site requirement gathering, development/customization, and staff training at handover.
 * Text is DRAFT copy, created with status "draft" until an admin approves and publishes it.
 */
class ServiceSeeder extends Seeder
{
    public function run(): void
    {
        $services = [
            [
                'requirement-analysis',
                'On-site Requirement Analysis',
                'MapPin',
                'Our team visits your business to understand how you work and capture your real requirements before the system is built.',
            ],
            [
                'development-customization',
                'Development & Customization',
                'Code',
                'We develop and adapt the system to match the requirements we gathered together with you.',
            ],
            [
                'training-handover',
                'Staff Training & Handover',
                'GraduationCap',
                'After development, our team trains your staff and hands over the system so they can use it with confidence.',
            ],
            [
                'support',
                'After-sales Support',
                'LifeBuoy',
                'After handover, our team stays with you to fix issues, answer questions and keep your system up to date.',
            ],
        ];

        foreach ($services as $i => [$slug, $title, $icon, $summary]) {
            Service::firstOrCreate(['slug' => $slug], [
                'title' => ['en' => $title],
                'summary' => ['en' => $summary],
                'icon' => $icon,
                'status' => Service::STATUS_DRAFT,
                'sort_order' => $i + 1,
            ]);
        }
    }
}
