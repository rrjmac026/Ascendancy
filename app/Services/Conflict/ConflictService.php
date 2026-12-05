<?php

namespace App\Services\Conflict;

use App\Enums\Conflict\ConflictStatus;
use App\Enums\Economy\TransactionType;
use App\Enums\Life\CharacterStatus;
use App\Exceptions\GameRuleException;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\Organizations\FactionRank;
use App\Models\World\District;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use App\Services\Life\EnergyService;
use App\Services\Organizations\MembershipService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use App\Models\Conflict\ConflictEvent;
use App\Services\Core\GameSettings;
use App\Models\Conflict\DistrictInfluence;
use App\Models\Economy\Wallet;

/** Declaring a conflict and fighting in it. Resolution lives in ConflictProcessor. */
class ConflictService
{
    public function __construct(
        private readonly TransferService $transfers,
        private readonly MembershipService $memberships,
        private readonly EnergyService $energy,
        private readonly OutboxService $outbox,
        private readonly GameSettings $settings,
    ) {}

    public function declarationCost(): int
    {
        return (int) $this->settings->get('conflict.declaration_cost', 100_000);
    }

    public function stakeMin(): int
    {
        return (int) $this->settings->get('conflict.stake_min', 0);
    }

    public function stakeMax(): int
    {
        return max($this->stakeMin(), (int) $this->settings->get('conflict.stake_max', 5_000_000));
    }

    /** What an attacker must put up against this faction. Unset = the minimum. */
    public function stakeFor(Faction $faction): int
    {
        return min($this->stakeMax(), max($this->stakeMin(), (int) ($faction->war_stake ?? $this->stakeMin())));
    }

    public function setWarStake(Character $actor, Faction $faction, int $amount): void
    {
        $mine = $this->memberships->activeMembership($actor, $faction->id);
        if ($mine === null || ($mine->rank?->level ?? 0) < FactionRank::LEADER_LEVEL) {
            throw new GameRuleException('Only the faction leader can set the war stake.');
        }
        if ($amount < $this->stakeMin() || $amount > $this->stakeMax()) {
            throw new GameRuleException("The stake must be between {$this->stakeMin()} and {$this->stakeMax()} (minor units).");
        }

        $faction->update(['war_stake' => $amount]);
    }

    public function actionEnergyCost(): int
    {
        return (int) $this->settings->get('conflict.action_energy_cost', 10);
    }

    public function declare(Character $actor, Faction $attacker, Faction $defender, District $district, string $key): Conflict
    {
        $ik = "{$attacker->id}:{$key}";

        try {
            return DB::transaction(function () use ($actor, $attacker, $defender, $district, $ik) {
                // Serialize everything that touches these two factions.
                Faction::whereIn('id', [$attacker->id, $defender->id])->orderBy('id')->lockForUpdate()->get();

                $existing = Conflict::where('idempotency_key', $ik)->first();
                if ($existing !== null) {
                    if ($existing->defender_faction_id !== $defender->id || $existing->district_id !== $district->id) {
                        throw new GameRuleException('That request key was already used for a different declaration.');
                    }

                    return $existing;
                }

                if ($attacker->id === $defender->id) {
                    throw new GameRuleException('You cannot declare a conflict on your own faction.');
                }
                if (! $attacker->type->playerCreatable() || ! $defender->type->playerCreatable()) {
                    throw new GameRuleException('Government institutions cannot be targeted this way.');
                }

                $mine = $this->memberships->activeMembership($actor, $attacker->id);
                if ($mine === null || ($mine->rank?->level ?? 0) < FactionRank::LEADER_LEVEL) {
                    throw new GameRuleException('Only the faction leader can declare a conflict.');
                }

                $minMembers = (int) $this->settings->get('conflict.min_members', 1);
                if ($attacker->activeMembers()->count() < $minMembers) {
                    throw new GameRuleException("Your faction needs at least {$minMembers} members to declare a conflict.");
                }

                $ids = [$attacker->id, $defender->id];
                $busy = Conflict::where('status', '!=', ConflictStatus::Resolved->value)
                    ->where(fn ($q) => $q->whereIn('attacker_faction_id', $ids)->orWhereIn('defender_faction_id', $ids))
                    ->exists();
                if ($busy) {
                    throw new GameRuleException('Your faction or the target is already in an unresolved war.');
                }
                $holders = DistrictInfluence::where('district_id', $district->id)
                    ->where('points', '>', 0)
                    ->pluck('faction_id');
                $defenderHoldsAny = DistrictInfluence::where('faction_id', $defender->id)
                    ->where('points', '>', 0)
                    ->exists();
                // A faction with land must be attacked on its land. A landless faction can be attacked anywhere.
                if ($holders->isNotEmpty() && ! $holders->contains($defender->id) && $defenderHoldsAny) {
                    throw new GameRuleException("{$defender->name} has no influence in {$district->name}. Pick a district they hold, or an unclaimed one.");
                }
                $shieldMinutes = (int) $this->settings->get('conflict.shield_minutes', 30);
                if ($shieldMinutes > 0) {
                    // The defender lost a recent war: it took part, and somebody else won.
                    $shielded = Conflict::where('status', ConflictStatus::Resolved->value)
                        ->where('resolved_at', '>', now()->subMinutes($shieldMinutes))
                        ->whereNotNull('winner_faction_id')
                        ->where('winner_faction_id', '!=', $defender->id)
                        ->where(fn ($q) => $q->where('attacker_faction_id', $defender->id)->orWhere('defender_faction_id', $defender->id))
                        ->exists();

                    if ($shielded) {
                        throw new GameRuleException("{$defender->name} just lost a war and is protected for {$shieldMinutes} minutes.");
                    }
                }

                $cooldown = (int) $this->settings->get('conflict.cooldown_minutes', 60);
                $recent = Conflict::where('attacker_faction_id', $attacker->id)
                    ->where('created_at', '>', now()->subMinutes($cooldown))
                    ->exists();
                if ($recent) {
                    throw new GameRuleException("Your faction must wait {$cooldown} minutes between declarations.");
                }

                if (Conflict::where('active_district_id', $district->id)->exists()) {
                    throw new GameRuleException('That district already has an open conflict.');
                }

                $treasury = $attacker->treasury()->first();
                if ($treasury === null) {
                    throw new GameRuleException('Your faction has no treasury.');
                }

                // Paid from the faction treasury, so the leader can't just burn personal money.
                $this->transfers->burn(
                    $treasury,
                    $this->declarationCost(),
                    TransactionType::ConflictDeclaration,
                    "War declaration against {$defender->name}",
                    "conflict-declare:{$ik}",
                    $actor->id,
                    ['attacker_faction_id' => $attacker->id, 'defender_faction_id' => $defender->id, 'district_id' => $district->id],
                );

                $stake = $this->stakeFor($defender->fresh());
                if ($stake > 0) {
                    $wallet = Wallet::whereKey($treasury->id)->lockForUpdate()->firstOrFail();
                    if ($wallet->available() < $stake) {
                        throw new GameRuleException('Your treasury cannot cover the war stake of '.number_format($stake / 100, 2).' ASD.');
                    }
                    $wallet->increment('reserved', $stake);
                }

               $startsAt = now()->addMinutes((int) $this->settings->get('conflict.prep_minutes', 5));
                $endsAt = $startsAt->copy()->addMinutes((int) $this->settings->get('conflict.active_minutes', 15));

                $conflict = Conflict::create([
                    'stake' => $stake,
                    'attacker_faction_id' => $attacker->id,
                    'defender_faction_id' => $defender->id,
                    'district_id' => $district->id,
                    'declared_by_character_id' => $actor->id,
                    'status' => ConflictStatus::Preparation,
                    'idempotency_key' => $ik,
                    'starts_at' => $startsAt,
                    'ends_at' => $endsAt,
                    'active_district_id' => $district->id,
                ]);

                $this->outbox->record('conflict.declared', [
                    'conflict_id' => $conflict->id,
                    'attacker_faction_id' => $attacker->id,
                    'defender_faction_id' => $defender->id,
                    'district_id' => $district->id,
                ], 'conflict', $conflict->id);

                return $conflict;
            });
        } catch (UniqueConstraintViolationException) {
            throw new GameRuleException('That district already has an open conflict.');
        }
    }

    /**
     * One war action. The server rolls the outcome; the browser only asks.
     * Besides fight points, the hit kills some enemy troops on the ground.
     *
     * @return array{points:int, side:string, kills:int}
     */
    public function fight(Character $actor, Conflict $conflict): array
    {
        return DB::transaction(function () use ($actor, $conflict) {
            $char = Character::whereKey($actor->id)->lockForUpdate()->firstOrFail();

            if ($char->status !== CharacterStatus::Active) {
                throw new GameRuleException("You cannot fight while {$char->status->value}.");
            }

            $c = Conflict::whereKey($conflict->id)->lockForUpdate()->firstOrFail();

            if ($c->status === ConflictStatus::Resolved || now()->lessThan($c->starts_at) || now()->greaterThanOrEqualTo($c->ends_at)) {
                throw new GameRuleException('This conflict is not in its fighting phase.');
            }

            $membership = FactionMembership::where('character_id', $char->id)
                ->where('status', FactionMembership::ACTIVE)
                ->first();

            if ($membership === null || ! in_array($membership->faction_id, [$c->attacker_faction_id, $c->defender_faction_id], true)) {
                throw new GameRuleException('Your faction is not part of this conflict.');
            }
            if ($membership->joined_at !== null && $membership->joined_at->greaterThan($c->created_at)) {
                throw new GameRuleException('You joined after this conflict was declared, so you cannot fight in it.');
            }

            $row = ConflictContribution::where('conflict_id', $c->id)->where('character_id', $char->id)->lockForUpdate()->first();
            if ($row !== null && $row->hp !== null && $row->hp <= 0) {
                throw new GameRuleException('You are knocked out and cannot fight in this war anymore.');
            }

            $this->energy->spend($char, $this->actionEnergyCost());

            $stats = $char->stats()->pluck('value', 'key');
            $points = random_int(5, 15)
                + 2 * (int) ($stats['strength'] ?? 0)
                + (int) ($stats['dexterity'] ?? 0)
                + intdiv((int) ($stats['endurance'] ?? 0), 2);

            $maxHp = $this->maxHpFor($stats);

            if ($row === null) {
                ConflictContribution::create([
                    'conflict_id' => $c->id,
                    'faction_id' => $membership->faction_id,
                    'character_id' => $char->id,
                    'points' => $points,
                    'actions' => 1,
                    'hp' => $maxHp,
                    'max_hp' => $maxHp,
                ]);
            } else {
                if ($row->hp === null) {
                    $row->max_hp = $maxHp;
                    $row->hp = $maxHp;
                }
                $row->points += $points;
                $row->actions += 1;
                $row->save();
            }

            $side = $membership->faction_id === $c->attacker_faction_id ? 'attacker' : 'defender';
            $c->increment($side.'_score', $points);

            // The hit also cuts down enemy troops that are already on the ground.
            $enemyColumn = $side === 'attacker' ? 'defender_troops' : 'attacker_troops';
            $divisor = max(1, (int) $this->settings->get('conflict.fight_kill_divisor', 5));
            $kills = min((int) $c->{$enemyColumn}, intdiv($points, $divisor));
            if ($kills > 0) {
                $c->decrement($enemyColumn, $kills);
            }

            $downedId = $this->hitEnemyPlayer($c, $side, $points);
            if ($downedId !== null) {
                ConflictEvent::create([
                    'conflict_id' => $c->id,
                    'kind' => 'down',
                    'side' => $side === 'attacker' ? 'defender' : 'attacker', // the victim's side
                    'character_id' => $downedId,
                ]);
            }

            return ['points' => $points, 'side' => $side, 'kills' => $kills];
        });
    }
        public function maxHpFor($stats): int
    {
        return max(1, (int) $this->settings->get('conflict.hp_base', 50)
            + (int) $this->settings->get('conflict.hp_per_endurance', 5) * (int) ($stats['endurance'] ?? 0));
    }

    /** Hurts one random enemy fighter. Returns the character id if they were knocked out. */
    private function hitEnemyPlayer(Conflict $c, string $side, int $points): ?int
    {
        $damage = intdiv($points, max(1, (int) $this->settings->get('conflict.player_hit_divisor', 3)));
        if ($damage <= 0) {
            return null;
        }

        $enemyFaction = $side === 'attacker' ? $c->defender_faction_id : $c->attacker_faction_id;

        $target = ConflictContribution::where('conflict_id', $c->id)
            ->where('faction_id', $enemyFaction)
            ->where('hp', '>', 0)
            ->inRandomOrder()
            ->lockForUpdate()
            ->first();

        if ($target === null) {
            return null;
        }

        $target->hp = max(0, $target->hp - $damage);
        if ($target->hp === 0) {
            $target->downed_at = now();
        }
        $target->save();

        return $target->hp === 0 ? $target->character_id : null;
    }
}