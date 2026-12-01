<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ActivityResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'type' => $this->type->value,
            'status' => $this->status->value,
            'payload' => $this->payload,
            'starts_at' => $this->starts_at,
            'due_at' => $this->due_at,
            'processed_at' => $this->processed_at,
            'seconds_remaining' => $this->status->value === 'pending'
                ? max(0, $this->due_at->timestamp - now()->timestamp)
                : 0,
        ];
    }
}