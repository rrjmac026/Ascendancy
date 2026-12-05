<?php

namespace App\Services\Conflict;

use App\Enums\Conflict\ConflictStatus;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Conflict\DistrictInfluence;
use App\Models\Conflict\FactionReserve;
use App\Models\Conflict\TroopMovement;
use App\Services\Core\OutboxService;
use Illuminate\Support\Facades\DB;
use App\Models\Conflict\ConflictEvent;
use App\Services\Core\GameSettings;
use App\Enums\Economy\TransactionType;
use App\Models\Economy\Wallet;
use App\Models\Organizations\Faction;
use App\Services\Economy\TransferService;

/**
 * Advances a conflict exactly once per step: lands troops, runs battle rounds, resolves.
 * Safe to retry: the row is locked and its state re-checked.
 * If the scheduler was down, missed battle rounds are caught up (bounded) and an overdue conflict is resolved.
 */
class ConflictProcessor
{
    public function __construct(
        private readonly OutboxService $outbox,
        private readonly GameSettings $settings,
        private readonly WarPrizeService $prizes,
        private readonly TransferService $transfers,
    ) {}

    public function process(int $conflictId): void
    {
        DB::transaction(function () use ($conflictId) {
            $c = Conflict::whereKey($conflictId)->lockForUpdate()->first();

            if (! $c || $c->status === ConflictStatus::Resolved) {
                return;
            }

            $this->landArrivals($c);

            if (now()->lessThan($c->starts_at)) {
                return;
            }

            if ($c->status === ConflictStatus::Preparation) {
                $c->update(['status' => ConflictStatus::Active, 'last_tick_at' => $c->starts_at]);

                $this->outbox->record('conflict.started', [
                    'conflict_id' => $c->id,
                    'district_id' => $c->district_id,
                ], 'conflict', $c->id);
            }

            $this->battle($c);

            // Last man standing ends the war at once; otherwise the timer does.
            if ($this->wipedOut($c) || now()->greaterThanOrEqualTo($c->ends_at)) {
                $this->resolve($c);
            }
        });
    }

    /** Troops whose travel time is over join their side. */
    private function landArrivals(Conflict $c): void
    {
        $due = TroopMovement::where('conflict_id', $c->id)
            ->whereNull('arrived_at')
            ->where('arrives_at', '<=', now())
            ->lockForUpdate()
            ->get();

        if ($due->isEmpty()) {
            return;
        }

        $attackers = 0;
        $defenders = 0;
        foreach ($due as $move) {
            if ($move->faction_id === $c->attacker_faction_id) {
                $attackers += $move->troops;
            } else {
                $defenders += $move->troops;
            }
            $move->update(['arrived_at' => now()]);
        }

        $c->update([
            'attacker_troops' => $c->attacker_troops + $attackers,
            'defender_troops' => $c->defender_troops + $defenders,
        ]);
    }

    /** One round per tick: both sides hit each other at the same time. Needs troops on both sides. */
    /** One round per tick: both sides hit each other at the same time. Needs troops on both sides. */
    private function battle(Conflict $c): void
    {
        $tick = max(1, (int) $this->settings->get('conflict.tick_seconds', 60));
        $from = $c->last_tick_at ?? $c->starts_at;
        $until = now()->lessThan($c->ends_at) ? now() : $c->ends_at;

        $ticks = intdiv($until->getTimestamp() - $from->getTimestamp(), $tick);
        if ($ticks <= 0) {
            return;
        }
        $ticks = min($ticks, max(1, (int) config('ascendancy.conflict.max_catchup_ticks', 20)));

        $rate = (float) $this->settings->get('conflict.troop_casualty_rate', 0.15);
        $a = $c->attacker_troops;
        $d = $c->defender_troops;

        for ($i = 0; $i < $ticks && $a > 0 && $d > 0; $i++) {
            $this->hurtPlayers($c, $a, $d);
            $aKills = min($d, max(1, (int) round($a * $rate * random_int(70, 130) / 100)));
            $dKills = min($a, max(1, (int) round($d * $rate * random_int(70, 130) / 100)));
            $a -= $dKills;
            $d -= $aKills;

            ConflictEvent::create([
                'conflict_id' => $c->id,
                'kind' => 'battle',
                'attacker_lost' => $dKills,
                'defender_lost' => $aKills,
            ]);
        }

        $c->update([
            'attacker_troops' => $a,
            'defender_troops' => $d,
            'last_tick_at' => $from->copy()->addSeconds($ticks * $tick),
        ]);
    }

    /** One side has no troops left (and none on the way) while the other still has some. */
    private function wipedOut(Conflict $c): bool
    {
        $attackerOut = $this->sideOut($c, $c->attacker_faction_id, $c->attacker_troops, $c->attacker_troops_sent);
        $defenderOut = $this->sideOut($c, $c->defender_faction_id, $c->defender_troops, $c->defender_troops_sent);

        return ($attackerOut && $c->defender_troops > 0)
            || ($defenderOut && $c->attacker_troops > 0)
            || ($attackerOut && $defenderOut);
    }

    private function sideOut(Conflict $c, int $factionId, int $onGround, int $sent): bool
    {
        if ($onGround > 0 || $sent <= 0) {
            return false;
        }

        return ! TroopMovement::where('conflict_id', $c->id)
            ->where('faction_id', $factionId)
            ->whereNull('arrived_at')
            ->exists();
    }

    private function resolve(Conflict $c): void
    {
        $divisor = max(1, (int) config('ascendancy.conflict.influence_weight_divisor', 4));
        $gain = (int) $this->settings->get('conflict.influence_gain', 100);
        $loss = (int) $this->settings->get('conflict.influence_loss', 50);
        $weight = 1; // troops decide the war: each surviving troop simply counts as 1

        $aInfluence = $this->influence($c->district_id, $c->attacker_faction_id);
        $dInfluence = $this->influence($c->district_id, $c->defender_faction_id);

        $aAlive = $c->attacker_troops;
        $dAlive = $c->defender_troops;

        // Last man standing: more troops left wins. Fight points break a tie, then the defender wins.
        $aTotal = $aAlive;
        $dTotal = $dAlive;

        $winnerId = null;
        $loserId = null;
        $outcome = 'stalemate';

        $prize = ['plunder' => 0, 'faction' => 0, 'leader' => 0, 'members' => 0];
        $anyEffort = $c->attacker_score > 0 || $c->defender_score > 0
            || $c->attacker_troops_sent > 0 || $c->defender_troops_sent > 0;
        if ($anyEffort) {
            $attackerWins = $aAlive > $dAlive
                || ($aAlive === $dAlive && $c->attacker_score > $c->defender_score);

            if ($attackerWins) {
                $winnerId = $c->attacker_faction_id;
                $loserId = $c->defender_faction_id;
                $outcome = 'attacker_victory';
            } else {
                $winnerId = $c->defender_faction_id;
                $loserId = $c->attacker_faction_id;
                $outcome = 'defender_victory';
            }

            $this->settleStake($c, $winnerId);
            $this->adjustInfluence($c->district_id, $winnerId, $gain);
            $this->adjustInfluence($c->district_id, $loserId, -$loss);
            $prize = $this->prizes->pay($c, $winnerId, $loserId);
        } else {
            $this->settleStake($c, null); // nobody fought: stake just goes back
        }

        // Survivors, and anyone still marching, go home to their reserve.
        $stillMarching = TroopMovement::where('conflict_id', $c->id)->whereNull('arrived_at')->lockForUpdate()->get();
        $aHome = $aAlive;
        $dHome = $dAlive;
        foreach ($stillMarching as $move) {
            if ($move->faction_id === $c->attacker_faction_id) {
                $aHome += $move->troops;
            } else {
                $dHome += $move->troops;
            }
            $move->update(['arrived_at' => now()]);
        }
        $this->returnToReserve($c->attacker_faction_id, $aHome);
        $this->returnToReserve($c->defender_faction_id, $dHome);

        $top = ConflictContribution::with('character:id,name')
            ->where('conflict_id', $c->id)
            ->orderByDesc('points')
            ->first();

        $c->update([
            'status' => ConflictStatus::Resolved,
            'winner_faction_id' => $winnerId,
            'resolved_at' => now(),
            'active_district_id' => null,
            'attacker_troops' => 0,
            'defender_troops' => 0,
            'summary' => [
                'stake' => $c->stake,
                'outcome' => $outcome,
                'attacker_total' => $aTotal,
                'defender_total' => $dTotal,
                'attacker_combat' => $c->attacker_score,
                'defender_combat' => $c->defender_score,
                'attacker_influence' => $aInfluence,
                'defender_influence' => $dInfluence,
                'attacker_troops_sent' => $c->attacker_troops_sent,
                'defender_troops_sent' => $c->defender_troops_sent,
                'attacker_troops_left' => $aAlive,
                'defender_troops_left' => $dAlive,
                'troop_weight' => $weight,
                'influence_divisor' => $divisor,
                'influence_gain' => $winnerId ? $gain : 0,
                'influence_loss' => $winnerId ? $loss : 0,
                'prize' => $prize,
                'top_character' => $top?->character?->name,
                'participants' => ConflictContribution::where('conflict_id', $c->id)->count(),
            ],
        ]);

        $this->outbox->record('conflict.resolved', [
            'conflict_id' => $c->id,
            'district_id' => $c->district_id,
            'winner_faction_id' => $winnerId,
            'outcome' => $outcome,
        ], 'conflict', $c->id);
    }

    private function returnToReserve(int $factionId, int $troops): void
    {
        if ($troops <= 0) {
            return;
        }

        FactionReserve::firstOrCreate(['faction_id' => $factionId], ['troops' => 0]);
        FactionReserve::where('faction_id', $factionId)->increment('troops', $troops);
    }

    private function influence(int $districtId, int $factionId): int
    {
        return (int) DistrictInfluence::where('district_id', $districtId)
            ->where('faction_id', $factionId)
            ->value('points');
    }

    private function adjustInfluence(int $districtId, int $factionId, int $delta): void
    {
        $row = DistrictInfluence::where('district_id', $districtId)
            ->where('faction_id', $factionId)
            ->lockForUpdate()
            ->first();

        if ($row === null) {
            $row = DistrictInfluence::create(['district_id' => $districtId, 'faction_id' => $factionId, 'points' => 0]);
        }

        $cap = (int) $this->settings->get('district_income.influence_cap', 500);
        $row->points = min($cap, max(0, $row->points + $delta));
        $row->save();
    }

        /** Enemy troops on the ground hurt the players on the field. A knock-out goes in the feed. */
    private function hurtPlayers(Conflict $c, int $attackerTroops, int $defenderTroops): void
    {
        $perTroop = (float) $this->settings->get('conflict.player_troop_damage', 0.05);
        if ($perTroop <= 0) {
            return;
        }

        $groups = [
            [$c->defender_faction_id, $attackerTroops, 'defender'],
            [$c->attacker_faction_id, $defenderTroops, 'attacker'],
        ];

        foreach ($groups as [$factionId, $enemyTroops, $side]) {
            if ($enemyTroops <= 0) {
                continue;
            }

            $players = ConflictContribution::where('conflict_id', $c->id)
                ->where('faction_id', $factionId)
                ->where('hp', '>', 0)
                ->lockForUpdate()
                ->get();

            foreach ($players as $p) {
                $damage = max(1, (int) round($enemyTroops * $perTroop * random_int(70, 130) / 100));
                $p->hp = max(0, $p->hp - $damage);

                if ($p->hp === 0) {
                    $p->downed_at = now();
                    ConflictEvent::create([
                        'conflict_id' => $c->id,
                        'kind' => 'down',
                        'side' => $side,
                        'character_id' => $p->character_id,
                    ]);
                }

                $p->save();
            }
        }
    }
    /** Release the attacker's reserved stake. If the defender won, it goes to the defender's treasury. */
    private function settleStake(Conflict $c, ?int $winnerId): void
    {
        if ($c->stake <= 0) {
            return;
        }

        $from = Faction::find($c->attacker_faction_id)?->treasury;
        if ($from === null) {
            return;
        }

        Wallet::whereKey($from->id)->decrement('reserved', $c->stake);

        if ($winnerId === $c->defender_faction_id) {
            $to = Faction::find($c->defender_faction_id)?->treasury;
            if ($to !== null) {
                $this->transfers->transfer(
                    $from, $to, $c->stake, TransactionType::WarStake,
                    "War stake lost in {$c->district->name}",
                    "conflict-stake:{$c->id}",
                    null,
                    ['conflict_id' => $c->id],
                );
            }
        }
    }
}