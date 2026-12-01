<?php

namespace App\Models\Core;

use Illuminate\Database\Eloquent\Model;

class OutboxEvent extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['event_type', 'aggregate_type', 'aggregate_id', 'payload', 'published_at'];

    protected function casts(): array
    {
        return [
            'payload' => 'array',
            'published_at' => 'datetime',
        ];
    }
}