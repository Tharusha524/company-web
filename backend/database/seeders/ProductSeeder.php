<?php

namespace Database\Seeders;

use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * The six real DIO products (names confirmed by the company).
 * Summaries are DRAFT copy and are created with status "draft" —
 * nothing becomes public until an admin reviews and publishes it.
 */
class ProductSeeder extends Seeder
{
    public function run(): void
    {
        $products = [
            ['erp', 'ERP System', 'Building2', 'Bring finance, inventory, purchasing and sales together in one connected system.'],
            ['supermarket-pos', 'Supermarket POS', 'ShoppingCart', 'A point-of-sale system built for supermarkets, with a fast checkout experience.'],
            ['retail-pos', 'Retail POS + Mobile App', 'Smartphone', 'Point-of-sale for retail shops, with a mobile app to follow your business anywhere.'],
            ['bizos', 'BizOS', 'ChartLine', 'See your daily business KPIs in one clear dashboard and act on them sooner.'],
            ['payroll', 'Payroll System', 'Wallet', 'Calculate and manage staff salaries, allowances and deductions in one place.'],
            ['gym-management', 'Gym Management System', 'Dumbbell', 'Manage members, memberships, payments and daily gym operations.'],
        ];

        foreach ($products as $i => [$slug, $name, $icon, $summary]) {
            Product::firstOrCreate(['slug' => $slug], [
                'name' => ['en' => $name],
                'summary' => ['en' => $summary],
                'icon' => $icon,
                'status' => Product::STATUS_DRAFT,
                'sort_order' => $i + 1,
                'is_featured' => $slug === 'bizos',
            ]);
        }
    }
}
