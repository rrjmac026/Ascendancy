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

        // Coordinates are WORLD coordinates: 0-300 on both axes across the whole map (public/images/map/*.jpg, 3x3 tiles).
        // x = pixel position / image width * 300, y = pixel position / image height * 300. Nudge by eye if a pin is off.
        // district: [name, description, x, y, radius, locations]
        // location: [name, slug, type, x, y, (optional) capacity]   (type 'home' = a house a player can live in)
        // Keep each location inside the district it was first seeded in (the unique key is district + slug).
        $districts = [
            'riverside' => ['Riverside', 'Quiet residential streets by the west coast. Where most newcomers start.', 60, 132, 40, [
                ['Riverside Apartments', 'riverside-apartments', 'home', 82.5, 111.6, 50],
                ['Riverside Market', 'riverside-market', 'market', 109.5, 164.2],
                ['Community Gym', 'community-gym', 'training', 125.6, 137.1],
                ['Red Gable House', 'red-gable-house', 'home', 35.9, 110],
                ['Walnut Cottage', 'walnut-cottage', 'home', 64.6, 108.4],
                ['Pine Lodge', 'pine-lodge', 'home', 22.4, 110],
                ['Violet House', 'violet-house', 'home', 46.6, 108.4],
                ['Oak Cottage', 'oak-cottage', 'home', 65.5, 130.7],
                ['Hillside Cabin', 'hillside-cabin', 'home', 22.4, 130.7],
                ['Green Roof House', 'green-roof-house', 'home', 35.9, 130.7],
                ['Crimson Manor', 'crimson-manor', 'home', 46.6, 156.2, 4],
                ['Maple Cottage', 'maple-cottage', 'home', 45.7, 134.2],
                ['Harbor View House', 'harbor-view-house', 'home', 28.5, 156.9],
                ['Linden House', 'linden-house', 'home', 68.1, 158.4],
                ['Rose House', 'rose-house', 'home', 89.1, 156.3],
            ]],
            'downtown' => ['Downtown', 'Glass towers, shops, banks and government buildings.', 245, 45, 34, [
                ['Meridian Central Bank', 'central-bank', 'bank', 246.7, 23.9],
                ['City Hall', 'city-hall', 'government', 285.3, 63.8],
                ['Employment Office', 'employment-office', 'workplace', 245.8, 76.5],
                ['Central Police Station', 'central-police', 'police_station', 279, 33.5],
            ]],
            'old-harbor' => ['Old Harbor', 'Docks, cranes, a lighthouse and shady deals.', 58, 202, 36, [
                ['Harbor Docks', 'harbor-docks', 'strategic', 44.9, 207],
                ['Dockside Warehouse', 'dockside-warehouse', 'business', 90, 199],
                ['Beach Hut', 'beach-hut', 'home', 23.3, 186.5],
                ['Harbor Lane Cottage', 'harbor-lane-cottage', 'home', 74.5, 184.3],
                ['Dockview Cottage', 'dockview-cottage', 'home', 89.7, 185.3],
            ]],
            'industrial-quarter' => ['Industrial Quarter', 'Factories, power lines and the hospital.', 257, 118, 26, [
                ['Meridian Steelworks', 'steelworks', 'workplace', 227.9, 130.7],
                ['Meridian General Hospital', 'general-hospital', 'hospital', 285.3, 122.7],
                ['Stonegate Prison', 'stonegate-prison', 'prison', 258.4, 121],
            ]],
            'eastside' => ['Eastside', 'Family homes and mansions in the east, with a pool lodge.', 252, 172, 34, [
                ['Bluebell House', 'bluebell-house', 'home', 235, 164.2],
                ['Redwood House', 'redwood-house', 'home', 260.2, 164.2],
                ['Pool Lodge', 'pool-lodge', 'home', 247.6, 192.9, 6],
                ['Cedar House', 'cedar-house', 'home', 215.3, 164.2],
                ['Sunset House', 'sunset-house', 'home', 280.8, 165.8],
                ['Bayline House', 'bayline-house', 'home', 290.7, 164.2],
            ]],

            // ---- districts with no business locations yet (add buildings as you place them) ----
            'rail-yard'     => ['Rail Yard', 'Freight tracks, trains and a crane yard.', 52, 40, 24, []],
            'foundry-row'   => ['Foundry Row', 'Workshops, warehouses and a grey industrial block.', 84, 72, 18, []],
            'pinewood'      => ['Pinewood', 'Forest, lake, cabins, a farm and a small chapel.', 152, 45, 32, [
                ['Lakeside Cabin', 'lakeside-cabin', 'home', 121.1, 14.5],
                ['Red Roof Cabin', 'red-roof-cabin', 'home', 116.8, 32.1],
                ['Brown Cabin', 'brown-cabin', 'home', 133.7, 40.4],
                ['Forest Lodge', 'forest-lodge', 'home', 110.4, 52.8],
                ['Blue Gable Cabin', 'blue-gable-cabin', 'home', 136.8, 57.6],
                ['Creekside House', 'creekside-house', 'home', 116.1, 74.5],
                ['Little Blue Cabin', 'little-blue-cabin', 'home', 131.6, 81.4],
                ['Chapel Manor', 'chapel-manor', 'home', 190.4, 29, 3],
            ]],
            'uptown'        => ['Campus Green', 'The school, sports field and the leafy middle of town.', 128, 120, 24, [
                ['Campus Cottage', 'campus-cottage', 'home', 143.5, 105.2],
                ['Elm House', 'elm-house', 'home', 156.1, 114.9],
                ['Birch House', 'birch-house', 'home', 164.4, 115.5],
                ['Willow House', 'willow-house', 'home', 172.7, 118],
                ['Poplar House', 'poplar-house', 'home', 188.7, 126.3],
                ['Ash House', 'ash-house', 'home', 177, 135.6],
                ['Blue Shutter House', 'blue-shutter-house', 'home', 145.6, 142.9],
                ['Track Side House', 'track-side-house', 'home', 107.7, 142.9],
                ['Garden House', 'garden-house', 'home', 127.5, 163.6],
                ['Terrace House', 'terrace-house', 'home', 144.4, 163.6],
                ['Stadium Row House', 'stadium-row-house', 'home', 114.7, 137.7],
                ['Riverbend House', 'riverbend-house', 'home', 178.8, 110.5],
            ]],
            'maple-heights' => ['Parkside', 'The grand resort house, gardens and fountain park.', 172, 185, 30, [
                ['Grand Resort House', 'grand-resort-house', 'home', 188.1, 160.5, 4],
                ['Parkview House', 'parkview-house', 'home', 112.4, 191.5],
                ['Fountain House', 'fountain-house', 'home', 134.5, 186.3],
            ]],
            'container-bay' => ['Dock Row', 'Blue warehouses and ship-supply yards by the water.', 118, 225, 18, []],
            'seaside'       => ['Seaside', 'Beach, boardwalk and marina.', 152, 258, 30, [
                ['Seaside Villa', 'seaside-villa', 'home', 182.3, 238.1],
            ]],
            'hillcrest'     => ['Hillcrest', 'Hilltop mansions and the golf course.', 262, 228, 30, [
                ['Hillcrest Manor', 'hillcrest-manor', 'home', 224.8, 191.5, 3],
                ['Fairway House', 'fairway-house', 'home', 278.9, 199.8],
                ['Ridge House', 'ridge-house', 'home', 215.4, 227.7],
                ['Crest Villa', 'crest-villa', 'home', 243.4, 217.4],
                ['Pond View House', 'pond-view-house', 'home', 239.9, 234],
                ['Summit House', 'summit-house', 'home', 243.4, 256.7],
                ['Cliffside House', 'cliffside-house', 'home', 217.8, 241.2],
            ]],
        ];

        foreach ($districts as $slug => [$name, $description, $x, $y, $radius, $locations]) {
            $district = $city->districts()->updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => $name,
                    'description' => $description,
                    'map_x' => $x,
                    'map_y' => $y,
                    'map_radius' => $radius,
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