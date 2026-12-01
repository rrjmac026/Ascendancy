<?php

namespace App\Models\Items;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ShopItem extends Model
{
    protected $fillable = ['shop_id', 'item_definition_id', 'price_override'];

    protected function casts(): array
    {
        return ['price_override' => 'integer'];
    }

    public function shop(): BelongsTo
    {
        return $this->belongsTo(Shop::class);
    }

    public function definition(): BelongsTo
    {
        return $this->belongsTo(ItemDefinition::class, 'item_definition_id');
    }

    public function unitPrice(): int
    {
        return $this->price_override ?? $this->definition->base_price;
    }
}