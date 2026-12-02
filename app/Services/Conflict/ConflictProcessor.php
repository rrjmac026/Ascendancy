<?php

namespace App\Services\Conflict;

use App\Enums\Conflict\ConflictStatus;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Conflict\DistrictInfluence;
use App\Services\Core\OutboxService;
use Illuminate\Support\Facades\DB;

/**
 * Advances a conflict through its lifecycle exactly once per step.
 * Safe to retry: the row is locked and its state re-checked.
 * If the scheduler was down, a conflict past its end time goes straight from preparation to resolved.
 */
class ConflictProcessor
{
    public function __construct(private readonly OutboxService $outbox) {}

    public function process(int $conflictId): void
    {
        DB::transaction(function () use ($conflictId) {
            $c = Conflict::whereKey($conflictId)->lockForUpdate()->first();

            if (! $c || $c->status === ConflictStatus::Resolved || now()->lessThan($c->starts_at)) {
                return;
            }

            if ($c->status === ConflictStatus::Preparation) {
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

    private function resolve(Conflict $c): void
    {
        $divisor = max(1, (int) config('ascendancy.conflict.influence_weight_divisor', 4));
        $gain = (int) config('ascendancy.conflict.influence_gain', 100);
        $loss = (int) config('ascendancy.conflict.influence_loss', 50);

        $aInfluence = $this->influence($c->district_id, $c->attacker_faction_id);
        $dInfluence = $this->influence($c->district_id, $c->defender_faction_id);

        // Combat is not the only dimension: existing presence in the district counts too.
        $aTotal = $c->attacker_score + intdiv($aInfluence, $divisor);
        $dTotal = $c->defender_score + intdiv($dInfluence, $divisor);

        $winnerId = null;
        $loserId = null;
        $outcome = 'stalemate';

        if ($c->attacker_score > 0 || $c->defender_score > 0) {
            // Ties go to the defender.
            if ($aTotal > $dTotal) {
                $winnerId = $c->attacker_faction_id;
                $loserId = $c->defender_faction_id;
                $outcome = 'attacker_victory';
            } else {
                $winnerId = $c->defender_faction_id;
                $loserId = $c->attacker_faction_id;
                $outcome = 'defender_victory';
            }

            $this->adjustInfluence($c->district_id, $winnerId, $gain);
            $this->adjustInfluence($c->district_id, $loserId, -$loss);
        }

        $top = ConflictContribution::with('character:id,name')
            ->where('conflict_id', $c->id)
            ->orderByDesc('points')
            ->first();

        $c->update([
            'status' => ConflictStatus::Resolved,
            'winner_faction_id' => $winnerId,
            'resolved_at' => now(),
            'active_district_id' => null,
            'summary' => [
                'outcome' => $outcome,
                'attacker_total' => $aTotal,
                'defender_total' => $dTotal,
                'attacker_combat' => $c->attacker_score,
                'defender_combat' => $c->defender_score,
                'attacker_influence' => $aInfluence,
                'defender_influence' => $dInfluence,
                'influence_gain' => $winnerId ? $gain : 0,
                'influence_loss' => $winnerId ? $loss : 0,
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

        $row->points = max(0, $row->points + $delta);
        $row->save();
    }
}