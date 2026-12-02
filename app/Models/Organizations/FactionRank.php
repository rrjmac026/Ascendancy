<?php

namespace App\Models\Organizations;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FactionRank extends Model
{
    public const LEADER_LEVEL = 100;

    public const APPROVE_MEMBERS = 'approve_members';
    public const KICK = 'kick';
    public const WITHDRAW_TREASURY = 'withdraw_treasury';

    protected $fillable = ['faction_id', 'name', 'level', 'permissions'];

    protected function casts(): array
    {
        return [
            'level' => 'integer',
            'permissions' => 'array',
        ];
    }

    public function faction(): BelongsTo
    {
        return $this->belongsTo(Faction::class);
    }

    public function can(string $permission): bool
    {
        return in_array($permission, $this->permissions ?? [], true);
    }
}