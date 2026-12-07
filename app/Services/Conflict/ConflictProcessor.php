<?php

namespace App\Services\Conflict;

use App\Enums\Conflict\ConflictStatus;
use App\Enums\Economy\TransactionType;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Conflict\DistrictInfluence;
use App\Models\Economy\Wallet;
use App\Models\Organizations\Faction;
use App\Services\Core\GameSettings;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use Illuminate\Support\Facades\DB;

/**
 * Advances a roster war: preparation -> active (power snapshot) -> resolved (one weighted roll).
 * Safe to retry: the row is locked and its state re-checked.
 */
class ConflictProcessor
{
    public function __construct(
        private readonly OutboxService $outbox,
        private readonly GameSettings $settings,
        private readonly WarPrizeService $prizes,
        private readonly TransferService $transfers,
        private readonly WarRosterService $roster,
    ) {}

    public function process(int $conflictId): void
    {
        DB::transaction(function () use ($conflictId) {
            $c = Conflict::whereKey($conflictId)->lockForUpdate()->first();

            if (! $c || $c->status === ConflictStatus::Resolved || now()->lessThan($c->starts_at)) {
                return;
            }

            if ($c->status === ConflictStatus::Preparation) {
                $this->snapshot($c);
                $c->update(['status' => ConflictStatus::Active]);

                $this->outbox->record('conflict.started', [
                    'conflict_id' => $c->id,
                    'district_id' => $c->district_id,
                ], 'conflict', $c->id);
            }

            if (now()->greaterThanOrEqualTo($c->ends_at)) {
                $this->resolve($c);
            }
        });
    }

    /** Freeze everyone's power. Rosters over the cap keep only the strongest. */
    private function snapshot(Conflict $c): void
    {
        $max = $this->roster->rosterMax();

        foreach ([$c->attacker_faction_id, $c->defender_faction_id] as $factionId) {
            $rows = ConflictContribution::with('character')
                ->where('conflict_id', $c->id)
                ->where('faction_id', $factionId)
                ->where('in_roster', true)
                ->lockForUpdate()
                ->get();

            $ranked = $rows->each(fn ($r) => $r->points = $this->roster->power($r->character))
                ->sortByDesc('points')
                ->values();

            foreach ($ranked as $i => $row) {
                $row->in_roster = $i < $max;
                $row->save();
            }
        }
    }

    /** The one dice roll. Protected so tests can force it. $chance is the attacker's win chance in percent. */
    protected function roll(float $chance): bool
    {
        return random_int(1, 10_000) <= (int) round($chance * 100);
    }

    private function resolve(Conflict $c): void
    {
        $gain = (int) $this->settings->get('conflict.influence_gain', 100);
        $loss = (int) $this->settings->get('conflict.influence_loss', 50);

        $side = fn (int $factionId) => ConflictContribution::where('conflict_id', $c->id)
            ->where('faction_id', $factionId)->where('in_roster', true);

        $aCount = $side($c->attacker_faction_id)->count();
        $dCount = $side($c->defender_faction_id)->count();
        $aPower = (int) $side($c->attacker_faction_id)->sum('points');
        $dPower = (int) $side($c->defender_faction_id)->sum('points');

        $aInfluence = $this->influence($c->district_id, $c->attacker_faction_id);
        $dInfluence = $this->influence($c->district_id, $c->defender_faction_id);

        $chance = null;
        $attackerWins = null;

        if ($aCount === 0 && $dCount === 0) {
            $attackerWins = null; // nobody showed up
        } elseif ($aCount === 0) {
            $attackerWins = false;
        } elseif ($dCount === 0) {
            $attackerWins = true;
        } else {
            $chance = $this->roster->attackerChance($aPower, $dPower);
            $attackerWins = $this->roll($chance);
        }

        $winnerId = null;
        $loserId = null;
        $outcome = 'stalemate';
        $upset = false;
        $prize = ['plunder' => 0, 'faction' => 0, 'leader' => 0, 'members' => 0];
        $top = null;

        if ($attackerWins !== null) {
            $winnerId = $attackerWins ? $c->attacker_faction_id : $c->defender_faction_id;
            $loserId = $attackerWins ? $c->defender_faction_id : $c->attacker_faction_id;
            $outcome = $attackerWins ? 'attacker_victory' : 'defender_victory';
            $upset = $attackerWins ? $aPower < $dPower : $dPower < $aPower;

            $this->settleStake($c, $winnerId);
            $this->adjustInfluence($c->district_id, $winnerId, $gain);
            $this->adjustInfluence($c->district_id, $loserId, -$loss);
            $prize = $this->prizes->pay($c, $winnerId, $loserId);

            $top = ConflictContribution::with('character:id,name')
                ->where('conflict_id', $c->id)
                ->where('faction_id', $winnerId)
                ->where('in_roster', true)
                ->orderByDesc('points')
                ->first();
        } else {
            $this->settleStake($c, null);
        }

        $c->update([
            'status' => ConflictStatus::Resolved,
            'winner_faction_id' => $winnerId,
            'resolved_at' => now(),
            'active_district_id' => null,
            'summary' => [
                'stake' => $c->stake,
                'outcome' => $outcome,
                'upset' => $upset,
                'attacker_power' => $aPower,
                'defender_power' => $dPower,
                'attacker_roster' => $aCount,
                'defender_roster' => $dCount,
                'attacker_chance' => $chance === null ? null : round($chance, 1),
                'attacker_influence' => $aInfluence,
                'defender_influence' => $dInfluence,
                'influence_gain' => $winnerId ? $gain : 0,
                'influence_loss' => $winnerId ? $loss : 0,
                'prize' => $prize,
                'top_character' => $top?->character?->name,
                'top_power' => $top?->points,
                'participants' => $aCount + $dCount,
            ],
        ]);

        $this->outbox->record('conflict.resolved', [
            'conflict_id' => $c->id,
            'district_id' => $c->district_id,
            'winner_faction_id' => $winnerId,
            'outcome' => $outcome,
        ], 'conflict', $c->id);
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