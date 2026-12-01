<?php

namespace App\Models\Economy;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;

class Wallet extends Model
{
    protected $fillable = ['owner_type', 'owner_id', 'currency_id', 'balance', 'reserved'];

    protected function casts(): array
    {
        return [
            'balance' => 'integer',
            'reserved' => 'integer',
        ];
    }

    public function owner(): MorphTo
    {
        return $this->morphTo();
    }

    public function currency(): BelongsTo
    {
        return $this->belongsTo(Currency::class);
    }

    /** Spendable funds = balance minus reserved. */
    public function available(): int
    {
        return $this->balance - $this->reserved;
    }
}