<?php

namespace App\Services\Economy;

use App\Enums\Economy\TransactionType;
use App\Exceptions\Economy\InsufficientFundsException;
use App\Exceptions\Economy\InvalidTransferException;
use App\Models\Economy\FinancialTransaction;
use App\Models\Economy\Wallet;
use App\Services\Core\OutboxService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The only place balances change.
 * - atomic: debit + credit + ledger row commit together or not at all
 * - idempotent: the same key never applies twice
 * - deadlock-safe: wallets are locked in ascending id order
 */
class TransferService
{
    public function __construct(private readonly OutboxService $outbox) {}

    public function transfer(
        Wallet $from,
        Wallet $to,
        int $amount,
        TransactionType $type,
        string $reason,
        string $idempotencyKey,
        ?int $actorCharacterId = null,
        ?array $meta = null,
    ): FinancialTransaction {
        return $this->execute($from->id, $to->id, $amount, $type, $reason, $idempotencyKey, $actorCharacterId, $meta);
    }

    /** Create money (grants, NPC wages, rewards). */
    public function mint(
        Wallet $to,
        int $amount,
        TransactionType $type,
        string $reason,
        string $idempotencyKey,
        ?int $actorCharacterId = null,
        ?array $meta = null,
    ): FinancialTransaction {
        return $this->execute(null, $to->id, $amount, $type, $reason, $idempotencyKey, $actorCharacterId, $meta);
    }

    /** Destroy money (fees, fines, taxes sunk out of the economy). */
    public function burn(
        Wallet $from,
        int $amount,
        TransactionType $type,
        string $reason,
        string $idempotencyKey,
        ?int $actorCharacterId = null,
        ?array $meta = null,
    ): FinancialTransaction {
        return $this->execute($from->id, null, $amount, $type, $reason, $idempotencyKey, $actorCharacterId, $meta);
    }

    private function execute(
        ?int $fromId,
        ?int $toId,
        int $amount,
        TransactionType $type,
        string $reason,
        string $key,
        ?int $actorId,
        ?array $meta,
    ): FinancialTransaction {
        try {
            return DB::transaction(
                fn () => $this->apply($fromId, $toId, $amount, $type, $reason, $key, $actorId, $meta)
            );
        } catch (UniqueConstraintViolationException $e) {
            // Two identical requests raced: the loser re-reads the winner's row.
            $existing = FinancialTransaction::where('idempotency_key', $key)->first();
            if ($existing === null) {
                throw $e;
            }

            return $this->assertSameRequest($existing, $fromId, $toId, $amount, $type);
        }
    }

    private function apply(
        ?int $fromId,
        ?int $toId,
        int $amount,
        TransactionType $type,
        string $reason,
        string $key,
        ?int $actorId,
        ?array $meta,
    ): FinancialTransaction {
        $existing = FinancialTransaction::where('idempotency_key', $key)->first();
        if ($existing !== null) {
            return $this->assertSameRequest($existing, $fromId, $toId, $amount, $type);
        }

        if ($amount <= 0) {
            throw new InvalidTransferException('Amount must be greater than zero.');
        }
        if ($fromId === null && $toId === null) {
            throw new InvalidTransferException('A transaction needs at least one wallet.');
        }
        if ($fromId === $toId) {
            throw new InvalidTransferException('Cannot transfer to the same wallet.');
        }

        $ids = array_values(array_filter([$fromId, $toId]));
        sort($ids);

        $wallets = Wallet::whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get()->keyBy('id');

        $from = $fromId !== null ? $wallets->get($fromId) : null;
        $to = $toId !== null ? $wallets->get($toId) : null;

        if (($fromId !== null && $from === null) || ($toId !== null && $to === null)) {
            throw new InvalidTransferException('Wallet not found.');
        }
        if ($from && $to && $from->currency_id !== $to->currency_id) {
            throw new InvalidTransferException('Wallets use different currencies.');
        }

        if ($from) {
            if ($from->available() < $amount) {
                throw new InsufficientFundsException();
            }
            $from->balance -= $amount;
            $from->save();
        }

        if ($to) {
            $to->balance += $amount;
            $to->save();
        }

        $transaction = FinancialTransaction::create([
            'uuid' => (string) Str::uuid(),
            'currency_id' => ($from ?? $to)->currency_id,
            'from_wallet_id' => $fromId,
            'to_wallet_id' => $toId,
            'amount' => $amount,
            'type' => $type,
            'reason' => $reason,
            'actor_character_id' => $actorId,
            'idempotency_key' => $key,
            'from_balance_after' => $from?->balance,
            'to_balance_after' => $to?->balance,
            'meta' => $meta,
        ]);

        $this->outbox->record('economy.transaction.completed', [
            'transaction_id' => $transaction->id,
            'from_wallet_id' => $fromId,
            'to_wallet_id' => $toId,
            'amount' => $amount,
            'type' => $type->value,
        ], 'financial_transaction', $transaction->id);

        return $transaction;
    }

    private function assertSameRequest(
        FinancialTransaction $existing,
        ?int $fromId,
        ?int $toId,
        int $amount,
        TransactionType $type,
    ): FinancialTransaction {
        $same = $existing->from_wallet_id === $fromId
            && $existing->to_wallet_id === $toId
            && $existing->amount === $amount
            && $existing->type === $type;

        if (! $same) {
            throw new InvalidTransferException('Idempotency key was already used for a different request.');
        }

        return $existing;
    }
}