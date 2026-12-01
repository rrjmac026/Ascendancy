<?php

namespace App\Http\Resources;

use App\Services\Life\EnergyService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CharacterResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $energy = app(EnergyService::class);

        return [
            'id' => $this->id,
            'name' => $this->name,
            'status' => $this->status->value,
            'energy' => $energy->current($this->resource),
            'max_energy' => $energy->max(),
            'city' => $this->whenLoaded('city', fn () => [
                'id' => $this->city->id,
                'name' => $this->city->name,
            ]),
            'district' => $this->whenLoaded('district', fn () => [
                'id' => $this->district->id,
                'name' => $this->district->name,
            ]),
            'stats' => $this->whenLoaded('stats', fn () => $this->stats->pluck('value', 'key')),
            'created_at' => $this->created_at,
        ];
    }
}