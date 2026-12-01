<?php

namespace App\Models\Life;

use App\Enums\Life\EmploymentStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Employment extends Model
{
    protected $fillable = [
        'character_id', 'job_position_id', 'status',
        'active_character_id', 'started_at', 'ended_at',
    ];

    protected function casts(): array
    {
        return [
            'status' => EmploymentStatus::class,
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
        ];
    }

    public function character(): BelongsTo
    {
        return $this->belongsTo(Character::class);
    }

    public function position(): BelongsTo
    {
        return $this->belongsTo(JobPosition::class, 'job_position_id');
    }
}