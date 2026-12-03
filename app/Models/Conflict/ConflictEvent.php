<?php

namespace App\Models\Conflict;

use App\Models\Life\Character;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ConflictEvent extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['conflict_id', 'kind', 'side', 'character_id', 'attacker_lost', 'defender_lost'];

    public function character(): BelongsTo
    {
        return $this->belongsTo(Character::class);
    }
}