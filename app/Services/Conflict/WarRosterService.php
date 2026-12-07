<?php

namespace App\Services\Conflict;

use App\Enums\Conflict\ConflictStatus;
use App\Exceptions\GameRuleException;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Life\Character;
use App\Models\Organizations\FactionMembership;
use App\Models\Organizations\FactionRank;
use App\Services\Core\GameSettings;
use Illuminate\Support\Facades\DB;

/** Sign-ups, the roster, war power and the (hidden) win odds. */
class WarRosterService
{
    public function __construct(private readonly GameSettings $settings) {}

    public function rosterMax(): int
    {
        return max(1, (int) $this->settings->get('conflict.roster_max', 10));
    }

    /** Stat-based war power. Snapshotted into conflict_contributions.points when the war starts. */
    public function power(Character $character): int
    {
        // Use the eager-loaded stats when we have them, so loops don't run a query per character.
        $stats = $character->relationLoaded('stats')
            ? $character->stats->pluck('value', 'key')
            : $character->stats()->pluck('value', 'key');

        $power = 0;
        foreach ((array) config('ascendancy.conflict.power_weights', []) as $stat => $weight) {
            $power += (int) $weight * (int) ($stats[$stat] ?? 0);
        }

        return $power;
    }

    /** Attacker win chance in percent, clamped. 50 when both sides are 0. */
    public function attackerChance(int $attackerPower, int $defenderPower): float
    {
        if ($attackerPower + $defenderPower <= 0) {
            return 50.0;
        }

        $k = max(1.0, (float) $this->settings->get('conflict.power_exponent', 1.5));
        $a = $attackerPower ** $k;
        $d = $defenderPower ** $k;
        $min = (float) $this->settings->get('conflict.chance_min', 5);
        $max = (float) $this->settings->get('conflict.chance_max', 95);

        return max($min, min($max, $a / ($a + $d) * 100));
    }

    /** Sign up for a war during preparation. Joining puts you in the roster. */
    public function join(Character $actor, Conflict $conflict): void
    {
        // Everything that doesn't need the lock happens first, so the lock is held as briefly as possible.
        $this->assertSignupOpen($conflict);
        $m = $this->membership($actor, $conflict);

        if ($m->joined_at !== null && $m->joined_at->greaterThan($conflict->created_at)) {
            throw new GameRuleException('You joined after this war was declared, so you cannot fight in it.');
        }

        $max = $this->rosterMax();

        DB::transaction(function () use ($actor, $conflict, $m, $max) {
            // Every roster write takes this lock first, so the checks below can't race each other.
            $this->lockOpenConflict($conflict->id);

            $row = ConflictContribution::where('conflict_id', $conflict->id)
                ->where('character_id', $actor->id)
                ->first(['id', 'in_roster']);
            if ($row !== null) {
                throw new GameRuleException($row->in_roster ? 'You are already on the roster.' : 'Your leader benched you for this war.');
            }

            $count = ConflictContribution::where('conflict_id', $conflict->id)
                ->where('faction_id', $m->faction_id)
                ->where('in_roster', true)
                ->count();
            if ($count >= $max) {
                throw new GameRuleException('The roster is full.');
            }

            ConflictContribution::create([
                'conflict_id' => $conflict->id,
                'faction_id' => $m->faction_id,
                'character_id' => $actor->id,
                'points' => 0,
                'in_roster' => true,
                'joined_at' => now(),
            ]);
        });
    }

    /** Take yourself off the roster (only while preparing, and only if the leader did not bench you). */
    public function withdraw(Character $actor, Conflict $conflict): void
    {
        $this->assertSignupOpen($conflict);

        DB::transaction(function () use ($actor, $conflict) {
            $this->lockOpenConflict($conflict->id);

            ConflictContribution::where('conflict_id', $conflict->id)
                ->where('character_id', $actor->id)
                ->where('in_roster', true)
                ->delete();
        });
    }

    /** Leader benches a member (or puts them back). */
    public function setBench(Character $actor, Conflict $conflict, int $characterId, bool $benched): void
    {
        $this->assertSignupOpen($conflict);
        $m = $this->membership($actor, $conflict);

        if (($m->rank?->level ?? 0) < FactionRank::LEADER_LEVEL) {
            throw new GameRuleException('Only the faction leader can manage the roster.');
        }

        $max = $this->rosterMax();

        DB::transaction(function () use ($conflict, $m, $characterId, $benched, $max) {
            $this->lockOpenConflict($conflict->id);

            $row = ConflictContribution::where('conflict_id', $conflict->id)
                ->where('faction_id', $m->faction_id)
                ->where('character_id', $characterId)
                ->first();
            if ($row === null) {
                throw new GameRuleException('That member has not signed up.');
            }

            if (! $benched && ! $row->in_roster) {
                $count = ConflictContribution::where('conflict_id', $conflict->id)
                    ->where('faction_id', $m->faction_id)
                    ->where('in_roster', true)
                    ->count();
                if ($count >= $max) {
                    throw new GameRuleException('The roster is full.');
                }
            }

            $row->update(['in_roster' => ! $benched]);
        });
    }

    /**
     * What the war page needs. Your own side only: the enemy roster and power stay hidden until the war ends.
     *
     * @return array<string, mixed>
     */
    public function panel(Character $actor, Conflict $conflict): array
    {
        $m = FactionMembership::with('rank')
            ->where('character_id', $actor->id)
            ->where('status', FactionMembership::ACTIVE)
            ->first();

        $side = match ($m?->faction_id) {
            $conflict->attacker_faction_id => 'attacker',
            $conflict->defender_faction_id => 'defender',
            default => null,
        };

        if ($side === null) {
            return ['side' => null];
        }

        $isLeader = ($m->rank?->level ?? 0) >= FactionRank::LEADER_LEVEL;
        $eligible = $m->joined_at === null || ! $m->joined_at->greaterThan($conflict->created_at);
        $phase = $conflict->phase();
        $open = $phase === 'preparation';

        $rows = ConflictContribution::where('conflict_id', $conflict->id)
            ->where('faction_id', $m->faction_id)
            ->get()
            ->keyBy('character_id');
        $mine = $rows->get($actor->id);

        $members = null;
        $total = 0;
        if ($isLeader) {
            $inactiveAfter = max(1, (int) $this->settings->get('conflict.inactive_after_minutes', 60));
            $cutoff = now()->subMinutes($inactiveAfter);

            // Eager-load stats so power() doesn't query once per member.
            $members = FactionMembership::with('character.stats')
                ->where('faction_id', $m->faction_id)
                ->where('status', FactionMembership::ACTIVE)
                ->get()
                ->map(function (FactionMembership $fm) use ($rows, $conflict, $open, $cutoff) {
                    $row = $rows->get($fm->character_id);
                    $power = $row !== null && ! $open ? (int) $row->points : $this->power($fm->character);
                    $seen = $fm->character->last_seen_at;

                    return [
                        'character_id' => $fm->character_id,
                        'name' => $fm->character->name,
                        'status' => $row === null ? 'none' : ($row->in_roster ? 'in' : 'benched'),
                        'power' => $power,
                        'eligible' => $fm->joined_at === null || ! $fm->joined_at->greaterThan($conflict->created_at),
                        'last_seen_at' => $seen?->toIso8601String(),
                        'inactive' => $seen === null || $seen->lessThan($cutoff),
                    ];
                })
                ->sortByDesc('power')
                ->values();
            $total = (int) $members->where('status', 'in')->sum('power');
        }

        return [
            'side' => $side,
            'is_leader' => $isLeader,
            'eligible' => $eligible,
            'status' => $mine === null ? 'none' : ($mine->in_roster ? 'in' : 'benched'),
            'can_join' => $open && $eligible && $mine === null,
            'can_withdraw' => $open && $mine?->in_roster === true,
            'my_power' => $this->power($actor),
            'roster_count' => $rows->where('in_roster', true)->count(),
            'roster_max' => $this->rosterMax(),
            'total_power' => $isLeader ? $total : null,
            'members' => $members,
        ];
    }

    /** Fast, lock-free check on the already-loaded conflict. Fails early before any transaction opens. */
    private function assertSignupOpen(Conflict $conflict): void
    {
        if ($conflict->status === ConflictStatus::Resolved || now()->greaterThanOrEqualTo($conflict->starts_at)) {
            throw new GameRuleException('Sign-up is closed. The war has started.');
        }
    }

    /** Take the per-war lock and re-check the state under it. Call inside a transaction only. */
    private function lockOpenConflict(int $conflictId): void
    {
        $c = Conflict::whereKey($conflictId)->lockForUpdate()->first(['id', 'status', 'starts_at']);

        if ($c === null || $c->status === ConflictStatus::Resolved || now()->greaterThanOrEqualTo($c->starts_at)) {
            throw new GameRuleException('Sign-up is closed. The war has started.');
        }
    }

    private function membership(Character $actor, Conflict $c): FactionMembership
    {
        $m = FactionMembership::with('rank')
            ->where('character_id', $actor->id)
            ->where('status', FactionMembership::ACTIVE)
            ->first();

        if ($m === null || ! in_array($m->faction_id, [$c->attacker_faction_id, $c->defender_faction_id], true)) {
            throw new GameRuleException('Your faction is not part of this war.');
        }

        return $m;
    }
}