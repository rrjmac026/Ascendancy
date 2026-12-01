<?php

namespace App\Models\Life;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CharacterStat extends Model
{
    protected $fillable = ['character_id', 'key', 'value'];

    public function character(): BelongsTo
    {
        return $this->belongsTo(Character::class);
    }
}