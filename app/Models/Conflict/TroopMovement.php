<?php

namespace App\Models\Conflict;

use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TroopMovement extends Model
{
    protected $fillable = ['conflict_id', 'faction_id', 'sent_by_character_id', 'troops', 'arrives_at', 'arrived_at'];

    protected function casts(): array
    {
        return [
            'troops' => 'integer',
            'arrives_at' => 'datetime',
            'arrived_at' => 'datetime',
        ];
    }

    public function conflict(): BelongsTo
    {
        return $this->belongsTo(Conflict::class);
    }

    public function faction(): BelongsTo
    {
        return $this->belongsTo(Faction::class);
    }

    public function sentBy(): BelongsTo
    {
        return $this->belongsTo(Character::class, 'sent_by_character_id');
    }
}