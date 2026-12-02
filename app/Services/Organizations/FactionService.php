<?php

namespace App\Services\Organizations;

use App\Enums\Economy\TransactionType;
use App\Enums\Organizations\FactionType;
use App\Exceptions\GameRuleException;
use App\Models\Economy\FinancialTransaction;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\Organizations\FactionRank;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class FactionService
{
    /** [name, level, permissions] */
    private const DEFAULT_RANKS = [
        ['Leader', FactionRank::LEADER_LEVEL, [FactionRank::APPROVE_MEMBERS, FactionRank::KICK, FactionRank::WITHDRAW_TREASURY]],
        ['Officer', 50, [FactionRank::APPROVE_MEMBERS]],
        ['Member', 10, []],
    ];

    public function __construct(
        private readonly TransferService $transfers,
        private readonly MembershipService $memberships,
        private readonly OutboxService $outbox,
    ) {}

    /** Founding fee in minor units (default 5,000.00). Override with config('ascendancy.factions.founding_cost'). */
    public function foundingCost(): int
    {
        return (int) config('ascendancy.factions.founding_cost', 500_000);
    }

    public function create(
        Character $founder,
        string $name,
        FactionType $type,
        ?string $description,
        string $idempotencyKey,
    ): Faction {
        if (! $type->playerCreatable()) {
            throw new GameRuleException('Players cannot found that kind of organization.');
        }

        try {
            return DB::transaction(function () use ($founder, $name, $type, $description, $idempotencyKey) {
                // Serializes concurrent attempts by the same character.
                Character::whereKey($founder->id)->lockForUpdate()->firstOrFail();

                if (FactionMembership::where('active_character_id', $founder->id)->exists()) {
                    throw new GameRuleException('Leave your current organization before founding a new one.');
                }
                if (Faction::where('name', $name)->exists()) {
                    throw new GameRuleException('That name is already taken.');
                }

                $wallet = $founder->wallets()->firstOrFail();

                $faction = Faction::create([
                    'name' => $name,
                    'slug' => $this->uniqueSlug($name),
                    'type' => $type,
                    'description' => $description,
                    'founder_character_id' => $founder->id,
                ]);

                $leaderRank = null;
                foreach (self::DEFAULT_RANKS as [$rankName, $level, $permissions]) {
                    $rank = $faction->ranks()->create(['name' => $rankName, 'level' => $level, 'permissions' => $permissions]);
                    if ($level === FactionRank::LEADER_LEVEL) {
                        $leaderRank = $rank;
                    }
                }

                $faction->treasury()->create([
                    'currency_id' => $wallet->currency_id,
                    'balance' => 0,
                    'reserved' => 0,
                ]);

                $this->transfers->burn(
                    $wallet,
                    $this->foundingCost(),
                    TransactionType::FactionFounding,
                    "Founded {$name}",
                    "faction-found:{$founder->id}:{$idempotencyKey}",
                    $founder->id,
                    ['faction_id' => $faction->id],
                );

                FactionMembership::create([
                    'faction_id' => $faction->id,
                    'character_id' => $founder->id,
                    'rank_id' => $leaderRank->id,
                    'status' => FactionMembership::ACTIVE,
                    'active_character_id' => $founder->id,
                    'applied_at' => now(),
                    'joined_at' => now(),
                ]);

                $this->outbox->record('organization.faction.created', [
                    'faction_id' => $faction->id,
                    'type' => $type->value,
                    'founder_character_id' => $founder->id,
                ], 'faction', $faction->id);

                return $faction;
            });
        } catch (UniqueConstraintViolationException) {
            throw new GameRuleException('Could not found the organization. The name or your membership was just taken.');
        }
    }

    public function deposit(Character $actor, Faction $faction, int $amount, string $idempotencyKey): FinancialTransaction
    {
        if ($this->memberships->activeMembership($actor, $faction->id) === null) {
            throw new GameRuleException('Only members can deposit into the treasury.');
        }

        return $this->transfers->transfer(
            $actor->wallets()->firstOrFail(),
            $faction->treasury()->firstOrFail(),
            $amount,
            TransactionType::TreasuryDeposit,
            "Deposit to {$faction->name}",
            "faction-deposit:{$actor->id}:{$idempotencyKey}",
            $actor->id,
            ['faction_id' => $faction->id],
        );
    }

    public function withdraw(Character $actor, Faction $faction, int $amount, string $idempotencyKey): FinancialTransaction
    {
        $this->memberships->requirePermission($actor, $faction->id, FactionRank::WITHDRAW_TREASURY);

        return $this->transfers->transfer(
            $faction->treasury()->firstOrFail(),
            $actor->wallets()->firstOrFail(),
            $amount,
            TransactionType::TreasuryWithdrawal,
            "Withdrawal from {$faction->name}",
            "faction-withdraw:{$actor->id}:{$idempotencyKey}",
            $actor->id,
            ['faction_id' => $faction->id],
        );
    }

    private function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'faction';
        $slug = $base;
        $i = 2;

        while (Faction::where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }
}