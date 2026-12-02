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

        // Map coordinates are percentages of public/images/town-map.jpg.
        // district: [name, description, map_x, map_y, map_radius, locations]
        // location: [name, slug, type, map_x, map_y]
        $districts = [
            'riverside' => ['Riverside', 'Quiet residential streets along the river. Where most newcomers start.', 20, 48, 11, [
                ['Riverside Apartments', 'riverside-apartments', 'home', 17.5, 33],
                ['Riverside Market', 'riverside-market', 'market', 31, 13],
                ['Community Gym', 'community-gym', 'training', 71, 44],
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
            ]],
            'industrial-quarter' => ['Industrial Quarter', 'Factories and heavy industry.', 93, 42, 8, [
                ['Meridian Steelworks', 'steelworks', 'workplace', 95, 50],
                ['Meridian General Hospital', 'general-hospital', 'hospital', 85.4, 33],
                ['Stonegate Prison', 'stonegate-prison', 'prison', 95, 36],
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

            foreach ($locations as [$locName, $locSlug, $type, $locX, $locY]) {
                $district->locations()->updateOrCreate(
                    ['slug' => $locSlug],
                    ['name' => $locName, 'type' => $type, 'is_open' => true, 'map_x' => $locX, 'map_y' => $locY],
                );
            }
        }
    }
}