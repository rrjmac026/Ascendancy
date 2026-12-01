<?php

namespace App\Models\Life;

use App\Enums\Life\ActivityStatus;
use App\Enums\Life\ActivityType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ScheduledActivity extends Model
{
    protected $fillable = [
        'character_id', 'type', 'status', 'payload', 'starts_at', 'due_at',
        'processed_at', 'attempts', 'active_character_id',
    ];

    protected function casts(): array
    {
        return [
            'type' => ActivityType::class,
            'status' => ActivityStatus::class,
            'payload' => 'array',
            'starts_at' => 'datetime',
            'due_at' => 'datetime',
            'processed_at' => 'datetime',
            'attempts' => 'integer',
        ];
    }

    public function character(): BelongsTo
    {
        return $this->belongsTo(Character::class);
    }

    public function isDue(): bool
    {
        return $this->due_at->lte(now());
    }
}