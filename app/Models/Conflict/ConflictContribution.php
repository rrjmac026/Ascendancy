<?php

namespace App\Models\Conflict;

use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ConflictContribution extends Model
{
   protected $fillable = ['conflict_id', 'faction_id', 'character_id', 'points', 'joined_at', 'in_roster'];
    protected function casts(): array
    {
        return [
            'points' => 'integer',
            'actions' => 'integer',
            'hp' => 'integer',
            'max_hp' => 'integer',
            'downed_at' => 'datetime',
            'joined_at' => 'datetime',
            'in_roster' => 'boolean',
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

    public function character(): BelongsTo
    {
        return $this->belongsTo(Character::class);
    }
}