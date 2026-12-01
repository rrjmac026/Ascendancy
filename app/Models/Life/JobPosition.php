<?php

namespace App\Models\Life;

use App\Models\World\Location;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobPosition extends Model
{
    protected $fillable = [
        'slug', 'name', 'description', 'location_id', 'wage',
        'shift_minutes', 'energy_cost', 'min_stats', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'wage' => 'integer',
            'shift_minutes' => 'integer',
            'energy_cost' => 'integer',
            'min_stats' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }
}