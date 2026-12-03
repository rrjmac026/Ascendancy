<?php

namespace App\Models\World;

use App\Enums\World\LocationType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class Location extends Model
{
    // Ownership columns are NOT mass assignable: only PropertyService sets them.
    protected $fillable = ['district_id', 'name', 'slug', 'type', 'is_open', 'meta', 'map_x', 'map_y', 'capacity', 'price'];

    protected function casts(): array
    {
        return [
            'type' => LocationType::class,
            'is_open' => 'boolean',
            'meta' => 'array',
            'map_x' => 'float',
            'map_y' => 'float',
            'capacity' => 'integer',
            'price' => 'integer',
            'purchased_at' => 'datetime',
        ];
    }

    public function district(): BelongsTo
    {
        return $this->belongsTo(District::class);
    }

    /** The Character or Faction that bought this building, if any. */
    public function owner(): MorphTo
    {
        return $this->morphTo();
    }
}