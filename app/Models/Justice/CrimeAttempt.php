<?php

namespace App\Models\Justice;

use Illuminate\Database\Eloquent\Model;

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
}