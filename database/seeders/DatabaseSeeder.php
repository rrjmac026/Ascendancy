<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            CurrencySeeder::class,
            WorldSeeder::class,
            JobSeeder::class,
            ItemSeeder::class,
            ProductionRecipeSeeder::class,
            ShopSeeder::class,
            AdminSeeder::class,
            PropertySeeder::class,
        ]);
    }
}