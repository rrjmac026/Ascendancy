<?php

namespace Database\Seeders;

use App\Models\Business\ProductionRecipe;
use App\Models\Items\ItemDefinition;
use Illuminate\Database\Seeder;

class ProductionRecipeSeeder extends Seeder
{
    public function run(): void
    {
        // [slug, name, business_type, minutes, inputs, output item slug, output quantity]
        $recipes = [
            ['smelt-metal-parts', 'Smelt Metal Parts', 'foundry', 10, [['item' => 'scrap-metal', 'qty' => 5]], 'metal-parts', 2],
            ['assemble-toolbox', 'Assemble Toolbox', 'workshop', 20, [['item' => 'metal-parts', 'qty' => 4]], 'toolbox', 1],
        ];

        foreach ($recipes as [$slug, $name, $type, $minutes, $inputs, $outputSlug, $outputQty]) {
            $output = ItemDefinition::where('slug', $outputSlug)->firstOrFail();

            ProductionRecipe::updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => $name,
                    'business_type' => $type,
                    'duration_minutes' => $minutes,
                    'inputs' => $inputs,
                    'output_item_definition_id' => $output->id,
                    'output_quantity' => $outputQty,
                    'is_active' => true,
                ],
            );
        }
    }
}