<?php

namespace App\Models\World;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Country extends Model
{
    protected $fillable = ['code', 'name'];

    public function cities(): HasMany
    {
        return $this->hasMany(City::class);
    }
}