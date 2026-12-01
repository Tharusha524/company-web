<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

/**
 * Production-safe seeding only: roles, settings with confirmed company details,
 * and real product names as drafts. No fake clients, testimonials, statistics
 * or admin accounts. Create the first admin with: php artisan app:create-admin
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            RolesAndPermissionsSeeder::class,
            SiteSettingsSeeder::class,
            ProductSeeder::class,
            ServiceSeeder::class,
            IndustrySeeder::class,
            HomePageSeeder::class,
            CompanyPagesSeeder::class,
            MenuSeeder::class,
            PartnerProgramSeeder::class,
        ]);
    }
}
