<?php

namespace App\Models\World;

use App\Enums\World\LocationType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Location extends Model
{
    protected $fillable = ['district_id', 'name', 'slug', 'type', 'is_open', 'meta', 'map_x', 'map_y', 'capacity'];

    protected function casts(): array
    {
        return [
            'type' => LocationType::class,
            'is_open' => 'boolean',
            'meta' => 'array',
            'map_x' => 'float',
            'map_y' => 'float',
            'capacity' => 'integer',
        ];
    }

    public function district(): BelongsTo
    {
        return $this->belongsTo(District::class);
    }
}