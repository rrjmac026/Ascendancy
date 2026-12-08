<?php

namespace App\Models\Justice;

use App\Models\Life\Character;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CrimeAttempt extends Model
{
    public $timestamps = false;

    protected $fillable = ['character_id', 'crime', 'idempotency_key', 'success', 'payout', 'jail_minutes'];

    protected function casts(): array
    {
        return [
            'success' => 'boolean',
            'payout' => 'integer',
            'jail_minutes' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    public function character(): BelongsTo
    {
        return $this->belongsTo(Character::class);
    }
}