<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WalletResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'currency' => $this->whenLoaded('currency', fn () => [
                'code' => $this->currency->code,
                'symbol' => $this->currency->symbol,
                'minor_unit_digits' => $this->currency->minor_unit_digits,
            ]),
            'balance' => $this->balance,       // minor units
            'reserved' => $this->reserved,
            'available' => $this->available(),
        ];
    }
}