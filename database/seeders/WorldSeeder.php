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

        $districts = [
            'riverside' => ['Riverside', 'Quiet residential streets along the river. Where most newcomers start.', [
                ['Riverside Apartments', 'riverside-apartments', 'home'],
                ['Riverside Market', 'riverside-market', 'market'],
                ['Community Gym', 'community-gym', 'training'],
            ]],
            'downtown' => ['Downtown', 'Offices, banks and government buildings.', [
                ['Meridian Central Bank', 'central-bank', 'bank'],
                ['City Hall', 'city-hall', 'government'],
                ['Employment Office', 'employment-office', 'workplace'],
                ['Central Police Station', 'central-police', 'police_station'],
            ]],
            'old-harbor' => ['Old Harbor', 'Docks, warehouses and shady deals.', [
                ['Harbor Docks', 'harbor-docks', 'strategic'],
                ['Dockside Warehouse', 'dockside-warehouse', 'business'],
            ]],
            'industrial-quarter' => ['Industrial Quarter', 'Factories and heavy industry.', [
                ['Meridian Steelworks', 'steelworks', 'workplace'],
                ['Meridian General Hospital', 'general-hospital', 'hospital'],
                ['Stonegate Prison', 'stonegate-prison', 'prison'],
            ]],
        ];

        foreach ($districts as $slug => [$name, $description, $locations]) {
            $district = $city->districts()->updateOrCreate(
                ['slug' => $slug],
                ['name' => $name, 'description' => $description],
            );

            foreach ($locations as [$locName, $locSlug, $type]) {
                $district->locations()->updateOrCreate(
                    ['slug' => $locSlug],
                    ['name' => $locName, 'type' => $type, 'is_open' => true],
                );
            }
        }
    }
}