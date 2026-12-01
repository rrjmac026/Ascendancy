<?php

namespace Database\Seeders;

use App\Models\Life\JobPosition;
use App\Models\World\Location;
use Illuminate\Database\Seeder;

class JobSeeder extends Seeder
{
    public function run(): void
    {
        // [slug, name, location slug, wage (minor units), shift minutes, energy, min stats, description]
        $jobs = [
            ['market-cashier', 'Market Cashier', 'riverside-market', 1500, 15, 5, [], 'Ring up groceries at the Riverside Market.'],
            ['warehouse-hand', 'Warehouse Hand', 'dockside-warehouse', 1800, 15, 8, [], 'Sort and stack crates in the dockside warehouse.'],
            ['dock-loader', 'Dock Loader', 'harbor-docks', 2200, 20, 10, ['strength' => 2], 'Heavy lifting on the harbor docks.'],
            ['steelworker', 'Steelworker', 'steelworks', 4500, 30, 20, ['endurance' => 3], 'Long shifts at the Meridian Steelworks.'],
            ['bank-teller', 'Bank Teller', 'central-bank', 5000, 30, 15, ['intelligence' => 3, 'charisma' => 2], 'Serve customers at Meridian Central Bank.'],
        ];

        foreach ($jobs as [$slug, $name, $locationSlug, $wage, $minutes, $energy, $minStats, $description]) {
            JobPosition::updateOrCreate(['slug' => $slug], [
                'name' => $name,
                'description' => $description,
                'location_id' => Location::where('slug', $locationSlug)->value('id'),
                'wage' => $wage,
                'shift_minutes' => $minutes,
                'energy_cost' => $energy,
                'min_stats' => $minStats ?: null,
                'is_active' => true,
            ]);
        }
    }
}