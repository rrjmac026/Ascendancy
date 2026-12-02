<?php

namespace App\Models\Organizations;

use App\Models\Life\Character;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FactionMembership extends Model
{
    public const PENDING = 'pending';
    public const ACTIVE = 'active';
    public const LEFT = 'left';
    public const KICKED = 'kicked';
    public const REJECTED = 'rejected';
    public const CANCELLED = 'cancelled';

    protected $fillable = [
        'faction_id', 'character_id', 'rank_id', 'status', 'active_character_id',
        'applied_at', 'joined_at', 'left_at',
    ];

    protected function casts(): array
    {
        return [
            'applied_at' => 'datetime',
            'joined_at' => 'datetime',
            'left_at' => 'datetime',
        ];
    }

    public function faction(): BelongsTo
    {
        return $this->belongsTo(Faction::class);
    }

    public function character(): BelongsTo
    {
        return $this->belongsTo(Character::class);
    }

    public function rank(): BelongsTo
    {
        return $this->belongsTo(FactionRank::class, 'rank_id');
    }
}