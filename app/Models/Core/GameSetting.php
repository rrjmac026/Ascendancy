<?php

namespace App\Models\Core;

use Illuminate\Database\Eloquent\Model;

class GameSetting extends Model
{
    protected $fillable = ['key', 'value', 'updated_by'];

    protected function casts(): array
    {
        return ['value' => 'json'];
    }
}