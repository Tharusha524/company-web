<?php

namespace Database\Seeders;

use App\Models\Menu;
use Illuminate\Database\Seeder;

/**
 * Default navigation structure (production-safe; editable in the admin panel).
 * Only links to sections that exist at launch; admins add Projects, Insights
 * and Careers when they have published content.
 */
class MenuSeeder extends Seeder
{
    public function run(): void
    {
        $menus = [
            'header' => ['Main navigation', [
                ['Products', '/products'],
                ['Services', '/services'],
                ['Industries', '/industries'],
                ['About', '/about'],
                ['Contact', '/contact'],
            ]],
            'footer_company' => ['Footer — Company', [
                ['About', '/about'],
                ['Services', '/services'],
                ['Industries', '/industries'],
                ['Contact', '/contact'],
                ['Request a quote', '/request-a-quote'],
            ]],
            'legal' => ['Legal links', [
                ['Privacy', '/privacy-policy'],
                ['Terms', '/terms'],
                ['Cookies', '/cookie-policy'],
            ]],
        ];

        foreach ($menus as $location => [$name, $items]) {
            $menu = Menu::firstOrCreate(['location' => $location], ['name' => $name]);

            if ($menu->allItems()->exists()) {
                continue; // never overwrite admin edits
            }

            foreach ($items as $i => [$label, $url]) {
                $menu->allItems()->create(['label' => ['en' => $label], 'url' => $url, 'sort_order' => $i + 1]);
            }
        }
    }
}
