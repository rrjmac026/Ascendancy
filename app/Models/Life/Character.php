<?php

namespace App\Models\Life;

use App\Enums\Life\CharacterStatus;
use App\Enums\Life\EmploymentStatus;
use App\Models\Economy\Wallet;
use App\Models\User;
use App\Models\World\City;
use App\Models\World\District;
use App\Models\World\Location;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class Character extends Model
{
    protected $fillable = [
        'user_id', 'name', 'city_id', 'district_id', 'location_id', 'home_location_id',
        'status', 'energy', 'energy_updated_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => CharacterStatus::class,
            'energy' => 'integer',
            'energy_updated_at' => 'datetime',
            'last_seen_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function city(): BelongsTo
    {
        return $this->belongsTo(City::class);
    }

    public function district(): BelongsTo
    {
        return $this->belongsTo(District::class);
    }

    public function location(): BelongsTo
    {
        return $this->belongsTo(Location::class);
    }

    /** The house this character lives in. */
    public function home(): BelongsTo
    {
        return $this->belongsTo(Location::class, 'home_location_id');
    }

    // Named "stats" (not "attributes") to avoid clashing with Eloquent's $attributes.
    public function stats(): HasMany
    {
        return $this->hasMany(CharacterStat::class);
    }

    public function wallets(): MorphMany
    {
        return $this->morphMany(Wallet::class, 'owner');
    }

    public function activeEmployment(): HasOne
    {
        return $this->hasOne(Employment::class)->where('status', EmploymentStatus::Active->value);
    }

    public function activities(): HasMany
    {
        return $this->hasMany(ScheduledActivity::class);
    }
}