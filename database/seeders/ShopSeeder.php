<?php

namespace Database\Seeders;

use App\Models\Items\ItemDefinition;
use App\Models\Items\Shop;
use App\Models\World\Location;
use Illuminate\Database\Seeder;

class ShopSeeder extends Seeder
{
    public function run(): void
    {
        $shops = [
            [
                'slug' => 'riverside-corner-store',
                'name' => 'Riverside Corner Store',
                'description' => 'Snacks, drinks and quick meals.',
                'location' => 'riverside-market',
                'items' => ['water-bottle' => null, 'sandwich' => null, 'coffee' => null, 'energy-drink' => null, 'hearty-meal' => null],
            ],
            [
                'slug' => 'harbor-supply-co',
                'name' => 'Harbor Supply Co.',
                'description' => 'Tools and gear for working folk.',
                'location' => 'dockside-warehouse',
                'items' => ['work-gloves' => null, 'toolbox' => null, 'scrap-metal' => 450, 'water-bottle' => 300],
            ],
        ];

        foreach ($shops as $data) {
            $shop = Shop::updateOrCreate(['slug' => $data['slug']], [
                'name' => $data['name'],
                'description' => $data['description'],
                'location_id' => Location::where('slug', $data['location'])->value('id'),
                'is_open' => true,
            ]);

            foreach ($data['items'] as $itemSlug => $priceOverride) {
                $shop->items()->updateOrCreate(
                    ['item_definition_id' => ItemDefinition::where('slug', $itemSlug)->firstOrFail()->id],
                    ['price_override' => $priceOverride],
                );
            }
        }
    }
}