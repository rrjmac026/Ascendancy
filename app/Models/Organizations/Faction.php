<?php

namespace App\Models\Organizations;

use App\Enums\Organizations\FactionType;
use App\Models\Economy\Wallet;
use App\Models\Life\Character;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphOne;

class Faction extends Model
{
    protected $fillable = ['name', 'slug', 'type', 'description', 'founder_character_id', 'war_stake'];

    protected function casts(): array
    {
        return [
            'type' => FactionType::class,
            'war_stake' => 'integer',   // inside casts()
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function founder(): BelongsTo
    {
        return $this->belongsTo(Character::class, 'founder_character_id');
    }

    public function ranks(): HasMany
    {
        return $this->hasMany(FactionRank::class);
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(FactionMembership::class);
    }

    public function activeMembers(): HasMany
    {
        return $this->hasMany(FactionMembership::class)->where('status', FactionMembership::ACTIVE);
    }

    public function treasury(): MorphOne
    {
        return $this->morphOne(Wallet::class, 'owner');
    }
}