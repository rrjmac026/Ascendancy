<?php

namespace App\Services\Conflict;

use App\Enums\Conflict\ConflictStatus;
use App\Enums\Economy\TransactionType;
use App\Exceptions\GameRuleException;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\FactionReserve;
use App\Models\Conflict\TroopMovement;
use App\Models\Economy\FinancialTransaction;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\Organizations\FactionRank;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use App\Services\Organizations\MembershipService;
use Illuminate\Support\Facades\DB;
use App\Services\Core\GameSettings;

/** Recruiting troops into a faction reserve and sending them to a conflict. Battle itself lives in ConflictProcessor. */
class ArmyService
{
    public function __construct(
        private readonly TransferService $transfers,
        private readonly MembershipService $memberships,
        private readonly OutboxService $outbox,
        private readonly GameSettings $settings,
    ) {}

    public function troopCost(): int
    {
        return (int) $this->settings->get('conflict.troop_cost', 5_000);
    }

    public function travelSeconds(): int
    {
        return (int) $this->settings->get('conflict.troop_travel_seconds', 60);
    }

    public function maxRecruit(): int
    {
        return (int) $this->settings->get('conflict.troop_max_recruit', 100);
    }

    public function reserve(int $factionId): int
    {
        return (int) FactionReserve::where('faction_id', $factionId)->value('troops');
    }

    /** Buy troops from the faction treasury. Needs the treasury permission (leader). Returns the new reserve size. */
    public function recruit(Character $actor, int $count, string $key): int
    {
        if ($count < 1 || $count > $this->maxRecruit()) {
            throw new GameRuleException("You can recruit 1 to {$this->maxRecruit()} troops at a time.");
        }

        return DB::transaction(function () use ($actor, $count, $key) {
            $mine = FactionMembership::where('character_id', $actor->id)
                ->where('status', FactionMembership::ACTIVE)
                ->first();
            if ($mine === null) {
                throw new GameRuleException('Join a faction first.');
            }

            $faction = Faction::whereKey($mine->faction_id)->lockForUpdate()->firstOrFail();
            $this->memberships->requirePermission($actor, $faction->id, FactionRank::WITHDRAW_TREASURY);

            $treasury = $faction->treasury()->first();
            if ($treasury === null) {
                throw new GameRuleException('Your faction has no treasury.');
            }

            $tx = $this->transfers->burn(
                $treasury,
                $count * $this->troopCost(),
                TransactionType::TroopRecruitment,
                "Recruited {$count} troops",
                "troops-recruit:{$faction->id}:{$key}",
                $actor->id,
                ['faction_id' => $faction->id, 'troops' => $count],
            );

            // A replayed request must not add troops twice.
            if ($tx instanceof FinancialTransaction && ! $tx->wasRecentlyCreated) {
                return $this->reserve($faction->id);
            }

            FactionReserve::firstOrCreate(['faction_id' => $faction->id], ['troops' => 0]);
            FactionReserve::where('faction_id', $faction->id)->increment('troops', $count);

            $this->outbox->record('conflict.troops_recruited', [
                'faction_id' => $faction->id,
                'troops' => $count,
            ], 'faction', $faction->id);

            return $this->reserve($faction->id);
        });
    }

    /** Send reserve troops to a conflict. Needs officer rank or higher. They arrive after the travel time. */
    public function send(Character $actor, Conflict $conflict, int $count): TroopMovement
    {
        if ($count < 1) {
            throw new GameRuleException('Send at least 1 troop.');
        }

        return DB::transaction(function () use ($actor, $conflict, $count) {
            $c = Conflict::whereKey($conflict->id)->lockForUpdate()->firstOrFail();

            if ($c->status === ConflictStatus::Resolved || now()->greaterThanOrEqualTo($c->ends_at)) {
                throw new GameRuleException('This conflict is over.');
            }

            $mine = FactionMembership::where('character_id', $actor->id)
                ->where('status', FactionMembership::ACTIVE)
                ->first();
            if ($mine === null || ! in_array($mine->faction_id, [$c->attacker_faction_id, $c->defender_faction_id], true)) {
                throw new GameRuleException('Your faction is not part of this conflict.');
            }

            $this->memberships->requirePermission($actor, $mine->faction_id, FactionRank::APPROVE_MEMBERS);

            $reserve = FactionReserve::where('faction_id', $mine->faction_id)->lockForUpdate()->first();
            $have = (int) ($reserve?->troops ?? 0);
            if ($reserve === null || $have < $count) {
                throw new GameRuleException("Your reserve only has {$have} troops.");
            }

            $reserve->troops = $have - $count;
            $reserve->save();

            $side = $mine->faction_id === $c->attacker_faction_id ? 'attacker' : 'defender';
            $c->increment($side.'_troops_sent', $count);

            $move = TroopMovement::create([
                'conflict_id' => $c->id,
                'faction_id' => $mine->faction_id,
                'sent_by_character_id' => $actor->id,
                'troops' => $count,
                'arrives_at' => now()->addSeconds($this->travelSeconds()),
            ]);

            $this->outbox->record('conflict.troops_sent', [
                'conflict_id' => $c->id,
                'faction_id' => $mine->faction_id,
                'troops' => $count,
            ], 'conflict', $c->id);

            return $move;
        });
    }

    /** Call back every troop of my faction that is still on the road. They return to the reserve. */
    public function recall(Character $actor, Conflict $conflict): int
    {
        return DB::transaction(function () use ($actor, $conflict) {
            $c = Conflict::whereKey($conflict->id)->lockForUpdate()->firstOrFail();

            if ($c->status === ConflictStatus::Resolved || now()->greaterThanOrEqualTo($c->ends_at)) {
                throw new GameRuleException('This conflict is over.');
            }

            $mine = FactionMembership::where('character_id', $actor->id)
                ->where('status', FactionMembership::ACTIVE)
                ->first();
            if ($mine === null || ! in_array($mine->faction_id, [$c->attacker_faction_id, $c->defender_faction_id], true)) {
                throw new GameRuleException('Your faction is not part of this conflict.');
            }

            $this->memberships->requirePermission($actor, $mine->faction_id, FactionRank::APPROVE_MEMBERS);

            $moves = TroopMovement::where('conflict_id', $c->id)
                ->where('faction_id', $mine->faction_id)
                ->whereNull('arrived_at')
                ->where('arrives_at', '>', now())
                ->lockForUpdate()
                ->get();

            $total = (int) $moves->sum('troops');
            if ($total < 1) {
                throw new GameRuleException('You have no troops on the road to recall.');
            }

            TroopMovement::whereIn('id', $moves->pluck('id'))->delete();

            $side = $mine->faction_id === $c->attacker_faction_id ? 'attacker' : 'defender';
            $c->decrement($side.'_troops_sent', $total);

            FactionReserve::firstOrCreate(['faction_id' => $mine->faction_id], ['troops' => 0]);
            FactionReserve::where('faction_id', $mine->faction_id)->increment('troops', $total);

            $this->outbox->record('conflict.troops_recalled', [
                'conflict_id' => $c->id,
                'faction_id' => $mine->faction_id,
                'troops' => $total,
            ], 'conflict', $c->id);

            return $total;
        });
    }

    /**
     * What the conflict page needs for the army card.
     *
     * @return array<string, mixed>
     */
    public function panel(Character $actor, Conflict $conflict): array
    {
        $mine = FactionMembership::with('rank')
            ->where('character_id', $actor->id)
            ->where('status', FactionMembership::ACTIVE)
            ->first();

        $side = null;
        if ($mine !== null) {
            $side = match ($mine->faction_id) {
                $conflict->attacker_faction_id => 'attacker',
                $conflict->defender_faction_id => 'defender',
                default => null,
            };
        }

        $level = (int) ($mine?->rank?->level ?? 0);
        $perms = (array) ($mine?->rank?->permissions ?? []);
        $isLeader = $level >= FactionRank::LEADER_LEVEL;
        $open = $conflict->status !== ConflictStatus::Resolved && now()->lessThan($conflict->ends_at);

        $marching = $conflict->movements()
            ->whereNull('arrived_at')
            ->orderBy('arrives_at')
            ->get()
            ->map(fn (TroopMovement $m) => [
                'side' => $m->faction_id === $conflict->attacker_faction_id ? 'attacker' : 'defender',
                'troops' => $m->troops,
                'seconds_left' => max(0, (int) ceil(now()->diffInSeconds($m->arrives_at, false))),
            ])
            ->values();

        return [
            'reserve' => $mine ? $this->reserve($mine->faction_id) : 0,
            'can_send' => $side !== null && $open && ($isLeader || in_array(FactionRank::APPROVE_MEMBERS, $perms, true)),
            'can_recruit' => $mine !== null && ($isLeader || in_array(FactionRank::WITHDRAW_TREASURY, $perms, true)),
            'troop_cost' => $this->troopCost(),
            'max_recruit' => $this->maxRecruit(),
            'travel_seconds' => $this->travelSeconds(),
            'marching' => $marching,
        ];
    }
}