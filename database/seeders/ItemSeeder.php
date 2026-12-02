<?php

namespace Database\Seeders;

use App\Models\Items\ItemDefinition;
use Illuminate\Database\Seeder;

class ItemSeeder extends Seeder
{
    public function run(): void
    {
        $items = [
            [
                'slug' => 'water-bottle', 'name' => 'Water Bottle', 'category' => 'consumable',
                'description' => 'A cold bottle of water. A small pick-me-up.',
                'base_price' => 250, 'max_stack' => 50, 'effects' => ['energy' => 5],
                'cooldown_key' => null, 'cooldown_seconds' => 0,
            ],
            [
                'slug' => 'sandwich', 'name' => 'Sandwich', 'category' => 'consumable',
                'description' => 'Ham and cheese on rye.',
                'base_price' => 500, 'max_stack' => 30, 'effects' => ['energy' => 10],
                'cooldown_key' => 'food', 'cooldown_seconds' => 300,
            ],
            [
                'slug' => 'hearty-meal', 'name' => 'Hearty Meal', 'category' => 'consumable',
                'description' => 'A full plate that keeps you going.',
                'base_price' => 2200, 'max_stack' => 10, 'effects' => ['energy' => 40],
                'cooldown_key' => 'food', 'cooldown_seconds' => 1800,
            ],
            [
                'slug' => 'coffee', 'name' => 'Coffee', 'category' => 'consumable',
                'description' => 'Strong and black.',
                'base_price' => 800, 'max_stack' => 30, 'effects' => ['energy' => 15],
                'cooldown_key' => 'booster', 'cooldown_seconds' => 900,
            ],
            [
                'slug' => 'energy-drink', 'name' => 'Energy Drink', 'category' => 'consumable',
                'description' => 'Neon-colored and questionable.',
                'base_price' => 1300, 'max_stack' => 20, 'effects' => ['energy' => 25],
                'cooldown_key' => 'booster', 'cooldown_seconds' => 1800,
            ],
            [
                'slug' => 'work-gloves', 'name' => 'Work Gloves', 'category' => 'equipment',
                'description' => 'Sturdy leather gloves.',
                'base_price' => 3500, 'max_stack' => 1, 'effects' => null,
                'cooldown_key' => null, 'cooldown_seconds' => 0,
            ],
            [
                'slug' => 'toolbox', 'name' => 'Toolbox', 'category' => 'tool',
                'description' => 'Wrenches, screwdrivers and a lot of tape.',
                'base_price' => 7500, 'max_stack' => 3, 'effects' => null,
                'cooldown_key' => null, 'cooldown_seconds' => 0,
            ],
            [
                'slug' => 'scrap-metal', 'name' => 'Scrap Metal', 'category' => 'material',
                'description' => 'Bits of salvage. Useful for production later.',
                'base_price' => 400, 'max_stack' => 99, 'effects' => null,
                'cooldown_key' => null, 'cooldown_seconds' => 0,
            ],
            [
                'slug' => 'metal-parts', 'name' => 'Metal Parts', 'category' => 'material',
                'description' => 'Cast and trimmed parts. Raw input for workshops.',
                'base_price' => 1200, 'max_stack' => 99, 'effects' => null,
                'cooldown_key' => null, 'cooldown_seconds' => 0,
            ],
        ];

        foreach ($items as $data) {
            ItemDefinition::updateOrCreate(
                ['slug' => $data['slug']],
                $data + ['is_tradable' => true, 'is_active' => true],
            );
        }
    }
}