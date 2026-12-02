<?php

namespace App\Models\Conflict;

use App\Models\Organizations\Faction;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FactionReserve extends Model
{
    protected $fillable = ['faction_id', 'troops'];

    protected function casts(): array
    {
        return ['troops' => 'integer'];
    }

    public function faction(): BelongsTo
    {
        return $this->belongsTo(Faction::class);
    }
}