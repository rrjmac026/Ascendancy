<?php

namespace App\Models\Conflict;

use App\Enums\Conflict\ConflictStatus;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\World\District;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Conflict extends Model
{
    protected $fillable = [
        'attacker_faction_id', 'defender_faction_id', 'district_id', 'declared_by_character_id',
        'status', 'idempotency_key', 'attacker_score', 'defender_score', 'winner_faction_id',
        'starts_at', 'ends_at', 'resolved_at', 'attempts', 'summary', 'active_district_id',
        'attacker_troops', 'defender_troops', 'attacker_troops_sent', 'defender_troops_sent', 'last_tick_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => ConflictStatus::class,
            'attacker_score' => 'integer',
            'defender_score' => 'integer',
            'attacker_troops' => 'integer',
            'defender_troops' => 'integer',
            'attacker_troops_sent' => 'integer',
            'defender_troops_sent' => 'integer',
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'resolved_at' => 'datetime',
            'last_tick_at' => 'datetime',
            'attempts' => 'integer',
            'summary' => 'array',
        ];
    }

    public function attacker(): BelongsTo
    {
        return $this->belongsTo(Faction::class, 'attacker_faction_id');
    }

    public function defender(): BelongsTo
    {
        return $this->belongsTo(Faction::class, 'defender_faction_id');
    }

    public function winner(): BelongsTo
    {
        return $this->belongsTo(Faction::class, 'winner_faction_id');
    }

    public function district(): BelongsTo
    {
        return $this->belongsTo(District::class);
    }

    public function declaredBy(): BelongsTo
    {
        return $this->belongsTo(Character::class, 'declared_by_character_id');
    }

    public function contributions(): HasMany
    {
        return $this->hasMany(ConflictContribution::class);
    }

    public function movements(): HasMany
    {
        return $this->hasMany(TroopMovement::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(ConflictEvent::class);
    }

    /** What the clock says, regardless of whether the scheduler has caught up yet. */
    public function phase(): string
    {
        if ($this->status === ConflictStatus::Resolved) {
            return 'resolved';
        }
        if (now()->lessThan($this->starts_at)) {
            return 'preparation';
        }
        if (now()->lessThan($this->ends_at)) {
            return 'active';
        }

        return 'ending';
    }

    /** Seconds until the current phase ends (0 when resolved or waiting for the scheduler). */
    public function secondsLeft(): int
    {
        $target = match ($this->phase()) {
            'preparation' => $this->starts_at,
            'active' => $this->ends_at,
            default => null,
        };

        return $target ? max(0, (int) ceil(now()->diffInSeconds($target, false))) : 0;
    }
}