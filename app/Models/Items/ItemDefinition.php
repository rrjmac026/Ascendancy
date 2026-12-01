<?php

namespace App\Models\Items;

use App\Enums\Items\ItemCategory;
use Illuminate\Database\Eloquent\Model;

class ItemDefinition extends Model
{
    protected $fillable = [
        'slug', 'name', 'description', 'category', 'base_price', 'max_stack',
        'is_tradable', 'effects', 'cooldown_key', 'cooldown_seconds', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'category' => ItemCategory::class,
            'base_price' => 'integer',
            'max_stack' => 'integer',
            'is_tradable' => 'boolean',
            'effects' => 'array',
            'cooldown_seconds' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function isUsable(): bool
    {
        return ! empty($this->effects);
    }
}