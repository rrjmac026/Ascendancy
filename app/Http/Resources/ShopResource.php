<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ShopResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'slug' => $this->slug,
            'name' => $this->name,
            'description' => $this->description,
            'is_open' => $this->is_open,
            'location' => $this->whenLoaded('location', fn () => $this->location?->name),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($listing) => [
                'item' => (new ItemResource($listing->definition))->resolve(),
                'price' => $listing->unitPrice(),
            ])->values()),
        ];
    }
}