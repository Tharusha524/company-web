<?php

namespace Database\Seeders;

use App\Models\Industry;
use App\Models\Product;
use Illuminate\Database\Seeder;

/**
 * Industries derived from DIO's real products. Text is DRAFT copy, created as
 * "draft" until an admin reviews and publishes it. Links each industry to its products.
 */
class IndustrySeeder extends Seeder
{
    public function run(): void
    {
        $industries = [
            ['supermarkets', 'Supermarkets', 'ShoppingCart', 'Checkout, stock and daily sales visibility.', ['supermarket-pos', 'bizos']],
            ['retail-shops', 'Retail shops', 'Store', 'Simple billing with your business in your pocket.', ['retail-pos', 'bizos']],
            ['gyms-fitness', 'Gyms & fitness', 'Dumbbell', 'Members, renewals and payments under control.', ['gym-management']],
            ['growing-companies', 'Growing companies', 'Users', 'Operations, people and performance connected.', ['erp', 'payroll', 'bizos']],
        ];

        foreach ($industries as $i => [$slug, $name, $icon, $summary, $productSlugs]) {
            $industry = Industry::firstOrCreate(['slug' => $slug], [
                'name' => ['en' => $name],
                'summary' => ['en' => $summary],
                'icon' => $icon,
                'status' => Industry::STATUS_DRAFT,
                'sort_order' => $i + 1,
            ]);

            $industry->products()->syncWithoutDetaching(Product::whereIn('slug', $productSlugs)->pluck('id'));
        }
    }
}
