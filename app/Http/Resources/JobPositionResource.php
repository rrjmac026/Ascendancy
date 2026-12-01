<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class JobPositionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'description' => $this->description,
            'location' => $this->whenLoaded('location', fn () => $this->location?->name),
            'wage' => $this->wage,                 // minor units per shift
            'shift_minutes' => $this->shift_minutes,
            'energy_cost' => $this->energy_cost,
            'min_stats' => $this->min_stats ?? (object) [],
        ];
    }
}