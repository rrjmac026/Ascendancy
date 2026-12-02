<?php

namespace App\Models\Business;

use App\Enums\Business\BusinessType;
use App\Models\Economy\Wallet;
use App\Models\Life\Character;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphOne;

class Business extends Model
{
    protected $fillable = ['owner_character_id', 'name', 'slug', 'type', 'description'];

    protected function casts(): array
    {
        return [
            'type' => BusinessType::class,
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(Character::class, 'owner_character_id');
    }

    public function treasury(): MorphOne
    {
        return $this->morphOne(Wallet::class, 'owner');
    }

    public function productionJobs(): HasMany
    {
        return $this->hasMany(ProductionJob::class);
    }
}