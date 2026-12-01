<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'slug' => $this->slug,
            'name' => $this->name,
            'description' => $this->description,
            'category' => $this->category->value,
            'base_price' => $this->base_price,   // minor units
            'max_stack' => $this->max_stack,
            'is_tradable' => $this->is_tradable,
            'usable' => $this->isUsable(),
            'effects' => $this->effects ?? (object) [],
            'cooldown_key' => $this->cooldown_key,
            'cooldown_seconds' => $this->cooldown_seconds,
        ];
    }
}