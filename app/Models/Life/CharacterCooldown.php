<?php

namespace App\Models\Life;

use Illuminate\Database\Eloquent\Model;

class CharacterCooldown extends Model
{
    protected $fillable = ['character_id', 'cooldown_key', 'expires_at'];

    protected function casts(): array
    {
        return ['expires_at' => 'datetime'];
    }
}