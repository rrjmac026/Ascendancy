<?php

namespace Database\Seeders;

use App\Models\World\City;
use App\Models\World\Country;
use Illuminate\Database\Seeder;

class WorldSeeder extends Seeder
{
    public function run(): void
    {
        $country = Country::updateOrCreate(['code' => 'AVR'], ['name' => 'Republic of Averin']);

        $city = City::updateOrCreate(
            ['slug' => 'port-meridian'],
            ['country_id' => $country->id, 'name' => 'Port Meridian', 'timezone' => 'UTC', 'is_active' => true],
        );

        // Map coordinates are percentages of public/images/town-map.jpg (placed by eye, nudge them if a house is off).
        // district: [name, description, map_x, map_y, map_radius, locations]
        // location: [name, slug, type, map_x, map_y]   (type 'home' = a house a player can live in)
        $districts = [
            'riverside' => ['Riverside', 'Quiet residential streets along the river. Where most newcomers start.', 20, 48, 11, [
                ['Riverside Apartments', 'riverside-apartments', 'home', 17.5, 33, 50],
                ['Riverside Market', 'riverside-market', 'market', 31, 13],
                ['Community Gym', 'community-gym', 'training', 71, 44],
                ['Red Gable House', 'red-gable-house', 'home', 5.1, 32.6],
                ['Walnut Cottage', 'walnut-cottage', 'home', 29.4, 32.6],
                ['Pine Lodge', 'pine-lodge', 'home', 5.1, 48.8],
                ['Violet House', 'violet-house', 'home', 17.1, 48.8],
                ['Oak Cottage', 'oak-cottage', 'home', 29.8, 48.8],
                ['Hillside Cabin', 'hillside-cabin', 'home', 5.5, 61.2],
                ['Green Roof House', 'green-roof-house', 'home', 20.3, 61.9],
                ['Crimson Manor', 'crimson-manor', 'home', 30.9, 62.5, 4],
            ]],
            'downtown' => ['Downtown', 'Offices, banks and government buildings.', 57, 38, 14, [
                ['Meridian Central Bank', 'central-bank', 'bank', 21, 13],
                ['City Hall', 'city-hall', 'government', 50, 36],
                ['Employment Office', 'employment-office', 'workplace', 57.8, 12],
                ['Central Police Station', 'central-police', 'police_station', 71, 66],
            ]],
            'old-harbor' => ['Old Harbor', 'Docks, warehouses and shady deals.', 13, 88, 9, [
                ['Harbor Docks', 'harbor-docks', 'strategic', 18, 90],
                ['Dockside Warehouse', 'dockside-warehouse', 'business', 8, 82],
                ['Beach Hut', 'beach-hut', 'home', 12, 78],
            ]],
            'industrial-quarter' => ['Industrial Quarter', 'Factories and heavy industry.', 93, 42, 8, [
                ['Meridian Steelworks', 'steelworks', 'workplace', 95, 50],
                ['Meridian General Hospital', 'general-hospital', 'hospital', 85.4, 33],
                ['Stonegate Prison', 'stonegate-prison', 'prison', 95, 36],
            ]],
            'eastside' => ['Eastside', 'Family homes south of the river, with a pool lodge and quiet streets.', 80, 76, 14, [
                ['Bluebell House', 'bluebell-house', 'home', 85.4, 65.8],
                ['Redwood House', 'redwood-house', 'home', 94.1, 65.1],
                ['Pool Lodge', 'pool-lodge', 'home', 58.5, 84.6, 6],
                ['Cedar House', 'cedar-house', 'home', 66.9, 85.3],
                ['Sunset House', 'sunset-house', 'home', 84.3, 84.6],
                ['Bayline House', 'bayline-house', 'home', 94.5, 85.3],
            ]],
        ];

        foreach ($districts as $slug => [$name, $description, $mapX, $mapY, $mapRadius, $locations]) {
            $district = $city->districts()->updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => $name,
                    'description' => $description,
                    'map_x' => $mapX,
                    'map_y' => $mapY,
                    'map_radius' => $mapRadius,
                ],
            );

            foreach ($locations as $loc) {
                [$locName, $locSlug, $type, $locX, $locY] = $loc;

                $district->locations()->updateOrCreate(
                    ['slug' => $locSlug],
                    [
                        'name' => $locName,
                        'type' => $type,
                        'is_open' => true,
                        'map_x' => $locX,
                        'map_y' => $locY,
                        'capacity' => $loc[5] ?? 1, // optional 6th value: how many can live here
                    ],
                );
            }
        }
    }
}