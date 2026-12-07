<?php

namespace App\Services\Conflict;

use App\Enums\Economy\TransactionType;
use App\Exceptions\GameRuleException;
use App\Models\Conflict\Conflict;
use App\Models\Conflict\ConflictContribution;
use App\Models\Life\Character;
use App\Models\Organizations\Faction;
use App\Models\Organizations\FactionMembership;
use App\Models\Organizations\FactionRank;
use App\Services\Core\GameSettings;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;

/**
 * Pays the war prize when a conflict resolves.
 *
 * 1. Winner takes plunder from the loser's treasury (percent of balance, capped).
 * 2. Leader gets their % from the winner treasury.
 * 3. Fighters split the rest by fight points.
 * 4. Whatever is left (faction share + rounding dust) stays in the winner treasury.
 *
 * Every transfer has a deterministic idempotency key, so a retry can't pay twice.
 */
class WarPrizeService
{
    public function __construct(
        private readonly TransferService $transfers,
        private readonly WalletService $wallets,
        private readonly GameSettings $settings,
    ) {}

    /** @return array{plunder:int, faction:int, leader:int, members:int} */
    public function pay(Conflict $c, int $winnerId, int $loserId): array
    {
        $none = ['plunder' => 0, 'faction' => 0, 'leader' => 0, 'members' => 0];

        $winner = Faction::with('treasury')->find($winnerId);
        $loser = Faction::with('treasury')->find($loserId);

        if (! $winner?->treasury || ! $loser?->treasury) {
            return $none;
        }

        $percent = max(0, min(100, (int) $this->settings->get('conflict.plunder_percent', 10)));
        $cap = max(0, (int) $this->settings->get('conflict.plunder_max', 500_000));

        $plunder = min(intdiv($loser->treasury->available() * $percent, 100), $cap);

        if ($plunder <= 0) {
            return $none;
        }

        try {
            $this->transfers->transfer(
                $loser->treasury,
                $winner->treasury,
                $plunder,
                TransactionType::WarPlunder,
                "War plunder: conflict #{$c->id}",
                "war-plunder:{$c->id}",
                null,
                ['conflict_id' => $c->id, 'winner_faction_id' => $winnerId, 'loser_faction_id' => $loserId],
            );
        } catch (GameRuleException) {
            // Loser spent their money in the meantime: no prize, but the war still resolves.
            return $none;
        }

        // Faction + leader shares are set by the admin; members get whatever is left.
        $factionPct = max(0, min(100, (int) $this->settings->get('conflict.prize_faction_percent', 50)));
        $leaderPct = max(0, min(100 - $factionPct, (int) $this->settings->get('conflict.prize_leader_percent', 10)));

        $leaderAmount = intdiv($plunder * $leaderPct, 100);
        $memberPool = $plunder - intdiv($plunder * $factionPct, 100) - $leaderAmount;

        $leaderPaid = $this->payLeader($c, $winner, $leaderAmount);
        $membersPaid = $this->payFighters($c, $winner, $memberPool);

        return [
            'plunder' => $plunder,
            'faction' => $plunder - $leaderPaid - $membersPaid,
            'leader' => $leaderPaid,
            'members' => $membersPaid,
        ];
    }

    private function payLeader(Conflict $c, Faction $winner, int $amount): int
    {
        if ($amount <= 0) {
            return 0;
        }

        $leader = FactionMembership::where('faction_id', $winner->id)
            ->where('status', FactionMembership::ACTIVE)
            ->whereHas('rank', fn ($q) => $q->where('level', '>=', FactionRank::LEADER_LEVEL))
            ->first();

        $character = $leader ? Character::find($leader->character_id) : null;

        if ($character === null) {
            return 0; // no leader found: the share stays in the treasury
        }

        $this->transfers->transfer(
            $winner->treasury,
            $this->wallets->openFor($character),
            $amount,
            TransactionType::WarReward,
            "War prize (leader): conflict #{$c->id}",
            "war-leader:{$c->id}:{$character->id}",
            null,
            ['conflict_id' => $c->id, 'role' => 'leader'],
        );

        return $amount;
    }

    private function payFighters(Conflict $c, Faction $winner, int $pool): int
    {
        if ($pool <= 0) {
            return 0;
        }

        $fighters = ConflictContribution::where('conflict_id', $c->id)
            ->where('faction_id', $winner->id)
            ->where('points', '>', 0)
            ->selectRaw('character_id, SUM(points) as pts')
            ->groupBy('character_id')
            ->where('in_roster', true)
            ->get();
            

        $totalPoints = (int) $fighters->sum('pts');

        if ($totalPoints <= 0) {
            return 0; // nobody fought: the share stays in the treasury
        }

        $characters = Character::whereIn('id', $fighters->pluck('character_id'))->get()->keyBy('id');
        $paid = 0;

        foreach ($fighters as $row) {
            $share = intdiv($pool * (int) $row->pts, $totalPoints);
            $character = $characters->get($row->character_id);

            if ($share <= 0 || $character === null) {
                continue;
            }

            $this->transfers->transfer(
                $winner->treasury,
                $this->wallets->openFor($character),
                $share,
                TransactionType::WarReward,
                "War prize (fighter): conflict #{$c->id}",
                "war-fighter:{$c->id}:{$character->id}",
                null,
                ['conflict_id' => $c->id, 'role' => 'fighter', 'points' => (int) $row->pts],
            );

            $paid += $share;
        }

        return $paid;
    }
}