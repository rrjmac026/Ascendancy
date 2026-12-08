<?php

namespace App\Models\Core;

use App\Models\Life\Character;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ActivityLog extends Model
{
    use MassPrunable;

    public $timestamps = false;

    protected $fillable = ['user_id', 'character_id', 'event', 'description', 'ok', 'details', 'ip', 'created_at'];

    protected function casts(): array
    {
        return [
            'ok' => 'boolean',
            'details' => 'array',
            'created_at' => 'datetime',
        ];
    }

    /** Old rows are deleted by the daily model:prune run. */
    public function prunable(): Builder
    {
        return static::where('created_at', '<=', now()->subDays((int) config('ascendancy.logs.retention_days', 90)));
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function character(): BelongsTo
    {
        return $this->belongsTo(Character::class);
    }
}