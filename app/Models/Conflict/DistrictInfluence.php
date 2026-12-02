<?php

namespace App\Models\Conflict;

use App\Models\Organizations\Faction;
use App\Models\World\District;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DistrictInfluence extends Model
{
    protected $table = 'district_influence';

    protected $fillable = ['district_id', 'faction_id', 'points'];

    protected function casts(): array
    {
        return ['points' => 'integer'];
    }

    public function district(): BelongsTo
    {
        return $this->belongsTo(District::class);
    }

    public function faction(): BelongsTo
    {
        return $this->belongsTo(Faction::class);
    }
}