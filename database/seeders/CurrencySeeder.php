<?php

namespace Database\Seeders;

use App\Models\Economy\Currency;
use Illuminate\Database\Seeder;

class CurrencySeeder extends Seeder
{
    public function run(): void
    {
        Currency::updateOrCreate(
            ['code' => 'ASD'],
            ['name' => 'Ascendancy Dollar', 'symbol' => '$', 'minor_unit_digits' => 2],
        );
    }
}