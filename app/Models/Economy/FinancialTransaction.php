<?php

namespace App\Models\Economy;

use App\Enums\Economy\TransactionType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LogicException;

/** Immutable ledger row: it can be created but never changed or deleted. */
class FinancialTransaction extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'uuid', 'currency_id', 'from_wallet_id', 'to_wallet_id', 'amount', 'type', 'reason',
        'actor_character_id', 'idempotency_key', 'from_balance_after', 'to_balance_after', 'meta',
    ];

    protected function casts(): array
    {
        return [
            'type' => TransactionType::class,
            'amount' => 'integer',
            'from_balance_after' => 'integer',
            'to_balance_after' => 'integer',
            'meta' => 'array',
        ];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Ledger transactions are immutable.'));
        static::deleting(fn () => throw new LogicException('Ledger transactions cannot be deleted.'));
    }

    public function fromWallet(): BelongsTo
    {
        return $this->belongsTo(Wallet::class, 'from_wallet_id');
    }

    public function toWallet(): BelongsTo
    {
        return $this->belongsTo(Wallet::class, 'to_wallet_id');
    }

    public function currency(): BelongsTo
    {
        return $this->belongsTo(Currency::class);
    }
}