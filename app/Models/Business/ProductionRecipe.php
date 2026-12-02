<?php

namespace App\Models\Business;

use App\Enums\Business\BusinessType;
use App\Models\Items\ItemDefinition;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductionRecipe extends Model
{
    protected $fillable = [
        'slug', 'name', 'business_type', 'duration_minutes', 'inputs',
        'output_item_definition_id', 'output_quantity', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'business_type' => BusinessType::class,
            'duration_minutes' => 'integer',
            'inputs' => 'array',
            'output_quantity' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function outputItem(): BelongsTo
    {
        return $this->belongsTo(ItemDefinition::class, 'output_item_definition_id');
    }
}