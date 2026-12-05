<?php

namespace App\Services\Organizations;

use App\Exceptions\GameRuleException;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\Organizations\FactionRank;
use App\Services\Core\OutboxService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;


class MembershipService
{
    private const OFFICER_LEVEL = 50;

    public function __construct(private readonly OutboxService $outbox) {}

    public function activeMembership(Character $character, int $factionId): ?FactionMembership
    {
        return FactionMembership::with('rank')
            ->where('faction_id', $factionId)
            ->where('character_id', $character->id)
            ->where('status', FactionMembership::ACTIVE)
            ->first();
    }

    /** Throws unless the character is an active member whose rank grants the permission. */
    public function requirePermission(Character $actor, int $factionId, string $permission): FactionMembership
    {
        $membership = $this->activeMembership($actor, $factionId);

        if ($membership === null || $membership->rank === null || ! $membership->rank->can($permission)) {
            throw new GameRuleException('You do not have permission to do that.');
        }

        return $membership;
    }

    public function apply(Character $character, Faction $faction, ?int $locationId = null): FactionMembership
    {
        try {
            return DB::transaction(function () use ($character, $faction, $locationId) {
                Character::whereKey($character->id)->lockForUpdate()->firstOrFail();

                if (FactionMembership::where('active_character_id', $character->id)->exists()) {
                    throw new GameRuleException('Leave or cancel your current organization first.');
                }

                // Only count the building if this faction really owns it.
                $viaId = $locationId === null ? null : \App\Models\World\Location::query()
                    ->whereKey($locationId)
                    ->where('owner_type', $faction->getMorphClass())
                    ->where('owner_id', $faction->id)
                    ->value('id');

                $membership = FactionMembership::create([
                    'faction_id' => $faction->id,
                    'character_id' => $character->id,
                    'status' => FactionMembership::PENDING,
                    'active_character_id' => $character->id,
                    'applied_at' => now(),
                    'applied_via_location_id' => $viaId,
                ]);

                $this->outbox->record('organization.membership.applied', [
                    'faction_id' => $faction->id,
                    'character_id' => $character->id,
                ], 'faction_membership', $membership->id);

                return $membership;
            });
        } catch (UniqueConstraintViolationException) {
            throw new GameRuleException('You already have a pending or active membership.');
        }
    }

    public function approve(Character $actor, FactionMembership $membership): void
    {
        DB::transaction(function () use ($actor, $membership) {
            $m = FactionMembership::whereKey($membership->id)->lockForUpdate()->firstOrFail();
            $this->requirePermission($actor, $m->faction_id, FactionRank::APPROVE_MEMBERS);

            if ($m->status !== FactionMembership::PENDING) {
                throw new GameRuleException('This application is no longer pending.');
            }

            $entryRank = FactionRank::where('faction_id', $m->faction_id)->orderBy('level')->firstOrFail();

            $m->update([
                'status' => FactionMembership::ACTIVE,
                'rank_id' => $entryRank->id,
                'joined_at' => now(),
            ]);

            $this->outbox->record('organization.membership.approved', [
                'faction_id' => $m->faction_id,
                'character_id' => $m->character_id,
                'approved_by' => $actor->id,
            ], 'faction_membership', $m->id);
        });
    }

    public function reject(Character $actor, FactionMembership $membership): void
    {
        DB::transaction(function () use ($actor, $membership) {
            $m = FactionMembership::whereKey($membership->id)->lockForUpdate()->firstOrFail();
            $this->requirePermission($actor, $m->faction_id, FactionRank::APPROVE_MEMBERS);

            if ($m->status !== FactionMembership::PENDING) {
                throw new GameRuleException('This application is no longer pending.');
            }

            $m->update([
                'status' => FactionMembership::REJECTED,
                'active_character_id' => null,
                'left_at' => now(),
            ]);
        });
    }

    public function kick(Character $actor, FactionMembership $membership): void
    {
        DB::transaction(function () use ($actor, $membership) {
            $target = FactionMembership::with('rank')->whereKey($membership->id)->lockForUpdate()->firstOrFail();
            $mine = $this->requirePermission($actor, $target->faction_id, FactionRank::KICK);

            if ($target->status !== FactionMembership::ACTIVE) {
                throw new GameRuleException('That person is not an active member.');
            }
            if ($target->character_id === $actor->id) {
                throw new GameRuleException('Use Leave to leave the organization.');
            }
            if (($target->rank?->level ?? 0) >= $mine->rank->level) {
                throw new GameRuleException('You can only remove members ranked below you.');
            }

            $target->update([
                'status' => FactionMembership::KICKED,
                'active_character_id' => null,
                'left_at' => now(),
            ]);

            $this->outbox->record('organization.membership.kicked', [
                'faction_id' => $target->faction_id,
                'character_id' => $target->character_id,
                'kicked_by' => $actor->id,
            ], 'faction_membership', $target->id);
        });
    }

    /** Leaves an organization, or cancels a pending application. */
    public function leave(Character $character): void
    {
        DB::transaction(function () use ($character) {
            $m = FactionMembership::with('rank')
                ->where('active_character_id', $character->id)
                ->lockForUpdate()
                ->first();

            if ($m === null) {
                throw new GameRuleException('You are not in an organization.');
            }

            if ($m->status === FactionMembership::PENDING) {
                $m->update(['status' => FactionMembership::CANCELLED, 'active_character_id' => null, 'left_at' => now()]);

                return;
            }

            if (($m->rank?->level ?? 0) >= FactionRank::LEADER_LEVEL) {
                throw new GameRuleException('Transfer leadership to another member before leaving.');
            }

            $m->update(['status' => FactionMembership::LEFT, 'active_character_id' => null, 'left_at' => now()]);

            $this->outbox->record('organization.membership.left', [
                'faction_id' => $m->faction_id,
                'character_id' => $character->id,
            ], 'faction_membership', $m->id);
        });
    }

    /** Leader hands leadership to another active member; the old leader becomes an Officer. */
    public function transferLeadership(Character $actor, FactionMembership $target): void
    {
        DB::transaction(function () use ($actor, $target) {
            $mine = FactionMembership::with('rank')
                ->where('active_character_id', $actor->id)
                ->where('status', FactionMembership::ACTIVE)
                ->first();

            if ($mine === null || ($mine->rank?->level ?? 0) < FactionRank::LEADER_LEVEL) {
                throw new GameRuleException('Only the leader can transfer leadership.');
            }
            if ($mine->id === $target->id) {
                throw new GameRuleException('You already lead this organization.');
            }

            // Lock both rows in id order to avoid deadlocks.
            $locked = FactionMembership::whereIn('id', [$mine->id, $target->id])
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $mineLocked = $locked->get($mine->id);
            $theirs = $locked->get($target->id);

            if (
                $mineLocked === null
                || $mineLocked->status !== FactionMembership::ACTIVE
                || $theirs === null
                || $theirs->faction_id !== $mineLocked->faction_id
                || $theirs->status !== FactionMembership::ACTIVE
            ) {
                throw new GameRuleException('That person is not an active member of your organization.');
            }

            $leaderRank = FactionRank::where('faction_id', $mineLocked->faction_id)
                ->where('level', FactionRank::LEADER_LEVEL)->firstOrFail();
            $officerRank = FactionRank::where('faction_id', $mineLocked->faction_id)
                ->where('level', self::OFFICER_LEVEL)->firstOrFail();

            $theirs->update(['rank_id' => $leaderRank->id]);
            $mineLocked->update(['rank_id' => $officerRank->id]);

            $this->outbox->record('organization.leadership.transferred', [
                'faction_id' => $mineLocked->faction_id,
                'from_character_id' => $mineLocked->character_id,
                'to_character_id' => $theirs->character_id,
            ], 'faction', $mineLocked->faction_id);
        });
    }

    /** Leader sets a member's rank by level (below Leader). Use transferLeadership for the top rank. */
    public function setRank(Character $actor, FactionMembership $target, int $level): void
    {
        DB::transaction(function () use ($actor, $target, $level) {
            $m = FactionMembership::whereKey($target->id)->lockForUpdate()->firstOrFail();
            $mine = $this->activeMembership($actor, $m->faction_id);

            if ($mine === null || ($mine->rank?->level ?? 0) < FactionRank::LEADER_LEVEL) {
                throw new GameRuleException('Only the leader can change ranks.');
            }
            if ($m->status !== FactionMembership::ACTIVE || $m->character_id === $actor->id) {
                throw new GameRuleException('You cannot change that member\'s rank.');
            }
            if ($level >= FactionRank::LEADER_LEVEL) {
                throw new GameRuleException('Use Make leader to hand over leadership.');
            }

            $rank = FactionRank::where('faction_id', $m->faction_id)->where('level', $level)->first();
            if ($rank === null) {
                throw new GameRuleException('That rank does not exist.');
            }

            $m->update(['rank_id' => $rank->id]);

            $this->outbox->record('organization.membership.rank_changed', [
                'faction_id' => $m->faction_id,
                'character_id' => $m->character_id,
                'rank_id' => $rank->id,
                'changed_by' => $actor->id,
            ], 'faction_membership', $m->id);
        });
    }
}