<?php

namespace App\Models\World;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class District extends Model
{
    protected $fillable = ['city_id', 'name', 'slug', 'description', 'map_x', 'map_y', 'map_radius'];

    protected function casts(): array
    {
        return ['map_x' => 'float', 'map_y' => 'float', 'map_radius' => 'float'];
    }

    public function city(): BelongsTo
    {
        return $this->belongsTo(City::class);
    }

    public function locations(): HasMany
    {
        return $this->hasMany(Location::class);
    }
}