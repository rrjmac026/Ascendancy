<?php

namespace Database\Seeders;

use App\Models\World\City;
use Illuminate\Database\Seeder;

/**
 * Buildings that can be bought as faction HQs or business sites. Safe to run again (it never touches owners).
 * World coordinates 0-300, measured from public/images/map world.png: x = px / 2576 * 300, y = py / 1449 * 300.
 * Prices are minor units (100_000 = 1,000.00 ASD). Nudge x/y by eye if a marker is off.
 * [district slug, name, slug, type, x, y, price]
 */
class PropertySeeder extends Seeder
{
    public function run(): void
    {
        $city = City::where('slug', 'port-meridian')->firstOrFail();

        $buildings = [
            ['rail-yard', 'Rail Depot', 'rail-depot', 'business', 39.6, 26.9, 350_000],
            ['rail-yard', 'Rail Crane Yard', 'rail-crane-yard', 'strategic', 50.1, 47.6, 600_000],
            ['rail-yard', 'Container Depot', 'container-depot', 'business', 24.5, 64.2, 300_000],

            ['foundry-row', 'Foundry Warehouse', 'foundry-warehouse', 'business', 78.0, 66.3, 280_000],
            ['foundry-row', 'Workshop Block', 'workshop-block', 'workplace', 75.7, 82.8, 220_000],

            ['pinewood', 'Pinewood Farm', 'pinewood-farm', 'business', 168.9, 64.2, 260_000],
            ['pinewood', 'Red Barn', 'red-barn', 'business', 175.3, 74.5, 200_000],
            ['pinewood', 'Pinewood Chapel', 'pinewood-chapel', 'strategic', 191.6, 68.3, 450_000],

            ['uptown', 'Meridian High School', 'meridian-high', 'training', 128.1, 113.9, 500_000],

            ['downtown', 'Skyline Tower', 'skyline-tower', 'business', 218.4, 22.8, 1_200_000],
            ['downtown', 'Glass Tower', 'glass-tower', 'business', 230.6, 20.7, 1_200_000],
            ['downtown', 'Downtown Offices', 'downtown-offices', 'business', 258.5, 19.7, 900_000],
            ['downtown', 'Arcade Shop 1', 'arcade-shop-1', 'market', 216.0, 78.7, 450_000],
            ['downtown', 'Arcade Shop 2', 'arcade-shop-2', 'market', 229.4, 78.7, 450_000],
            ['downtown', 'Arcade Shop 3', 'arcade-shop-3', 'market', 259.1, 78.7, 450_000],

            ['old-harbor', 'Harbor Lighthouse', 'harbor-lighthouse', 'strategic', 18.0, 200.8, 700_000],
            ['old-harbor', 'Port Cranes', 'port-cranes', 'strategic', 39.6, 196.7, 900_000],
            ['old-harbor', 'Container Terminal', 'container-terminal', 'business', 55.9, 213.3, 750_000],
            ['old-harbor', 'Cargo Warehouse', 'cargo-warehouse', 'business', 89.7, 227.7, 350_000],

            ['container-bay', 'Blue Shipping Hall', 'blue-shipping-hall', 'business', 110.0, 225.7, 400_000],
            ['seaside', 'Seaside Marina', 'seaside-marina', 'business', 152.6, 258.8, 650_000],
            ['hillcrest', 'Hillcrest Golf Club', 'hillcrest-golf-club', 'business', 267.9, 238.1, 800_000],
        ];

        foreach ($buildings as [$districtSlug, $name, $slug, $type, $x, $y, $price]) {
            $district = $city->districts()->where('slug', $districtSlug)->first();
            if ($district === null) {
                continue;
            }

            $district->locations()->updateOrCreate(
                ['slug' => $slug],
                ['name' => $name, 'type' => $type, 'is_open' => true, 'map_x' => $x, 'map_y' => $y, 'capacity' => 1, 'price' => $price],
            );
        }

                // Extra buildings spotted on the map. Each one joins the nearest district by position.
        $districts = $city->districts()->get();
        $nearest = fn (float $x, float $y) => $districts
            ->sortBy(fn ($d) => hypot(($d->map_x ?? 9999) - $x, ($d->map_y ?? 9999) - $y))
            ->first();

        // [name, slug, type, x, y, price]
        $extra = [
            ['Blue Rail Warehouse', 'blue-rail-warehouse', 'business', 28.6, 38.6, 320_000],
            ['Old Water Tower', 'old-water-tower', 'strategic', 40.5, 67.0, 500_000],
            ['Orange Brick Depot', 'orange-brick-depot', 'business', 54.0, 67.0, 300_000],
            ['Foundry Annex', 'foundry-annex', 'workplace', 87.8, 85.8, 240_000],

            ['Riverside Tower West', 'riverside-tower-west', 'business', 77.2, 119.0, 700_000],
            ['Riverside Tower East', 'riverside-tower-east', 'business', 90.8, 120.1, 700_000],

            ['Twin Tower North', 'twin-tower-north', 'business', 159.8, 129.9, 800_000],
            ['Twin Tower South', 'twin-tower-south', 'business', 160.1, 146.3, 800_000],

            ['Blue Glass Tower', 'blue-glass-tower', 'business', 216.2, 59.6, 1_000_000],
            ['Crown Tower', 'crown-tower', 'business', 256.5, 52.2, 1_100_000],

            ['Meridian Private Clinic', 'meridian-private-clinic', 'business', 280.4, 132.6, 900_000],
            ['Faction Row Hall', 'faction-row-hall', 'business', 122.8, 194.5, 350_000],
        ];

        foreach ($extra as [$name, $slug, $type, $x, $y, $price]) {
            $nearest($x, $y)?->locations()->updateOrCreate(
                ['slug' => $slug],
                ['name' => $name, 'type' => $type, 'is_open' => true, 'map_x' => $x, 'map_y' => $y, 'capacity' => 1, 'price' => $price],
            );
        }

        // Buildings that were already seeded become buyable too.
        $existing = [
            'dockside-warehouse' => 300_000,
            'harbor-docks' => 800_000,
            'community-gym' => 250_000,
            'steelworks' => 1_000_000,
        ];

        // Ordinary houses can be bought too (apartment blocks stay off the market). 1,000.00 ASD per resident slot.
        \App\Models\World\Location::where('type', 'home')
            ->where('capacity', '<=', 10)
            ->whereNull('owner_id')
            ->get()
            ->each(fn ($l) => $l->update(['price' => 100_000 * max(1, (int) $l->capacity)]));

        foreach ($existing as $slug => $price) {
            \App\Models\World\Location::where('slug', $slug)->update(['price' => $price]);
        }
    }
}