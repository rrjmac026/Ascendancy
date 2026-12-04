<?php

namespace App\Services\Life;

use App\Enums\Economy\TransactionType;
use App\Enums\Life\ActivityStatus;
use App\Enums\Life\ActivityType;
use App\Models\Life\Character;
use App\Models\Life\CharacterStat;
use App\Models\Life\ScheduledActivity;
use App\Services\Core\OutboxService;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use Illuminate\Support\Facades\DB;
use App\Enums\Life\CharacterStatus;

/**
 * Completes a due activity exactly once.
 * Idempotent: the row is locked and its status re-checked, and the wage uses a
 * deterministic idempotency key, so retries and duplicate dispatches are harmless.
 */
class ActivityProcessor
{
    public function __construct(
        private readonly WalletService $wallets,
        private readonly TransferService $transfers,
        private readonly OutboxService $outbox,
    ) {}

    public function process(int $activityId): void
    {
        DB::transaction(function () use ($activityId) {
            $activity = ScheduledActivity::whereKey($activityId)->lockForUpdate()->first();

            if (! $activity || $activity->status !== ActivityStatus::Pending || ! $activity->isDue()) {
                return;
            }

            match ($activity->type) {
                ActivityType::Shift => $this->completeShift($activity),
                ActivityType::Training => $this->completeTraining($activity),
                ActivityType::Jail => $this->completeJail($activity),
            };

            $activity->update([
                'status' => ActivityStatus::Completed,
                'processed_at' => now(),
                'active_character_id' => null,
            ]);

            $this->outbox->record('activity.completed', [
                'activity_id' => $activity->id,
                'character_id' => $activity->character_id,
                'type' => $activity->type->value,
            ], 'scheduled_activity', $activity->id);
        });
    }

    private function completeShift(ScheduledActivity $activity): void
    {
        $character = Character::findOrFail($activity->character_id);
        $wallet = $this->wallets->openFor($character);

        $this->transfers->mint(
            to: $wallet,
            amount: (int) $activity->payload['wage'],
            type: TransactionType::Wage,
            reason: 'Wage: ' . $activity->payload['job_name'],
            idempotencyKey: "activity:{$activity->id}:wage",
            actorCharacterId: $character->id,
            meta: ['activity_id' => $activity->id],
        );
    }

    private function completeTraining(ScheduledActivity $activity): void
    {
        $stat = CharacterStat::where('character_id', $activity->character_id)
            ->where('key', $activity->payload['stat'])
            ->lockForUpdate()
            ->firstOrFail();

        $stat->value = min(
            (int) config('ascendancy.character.stat_cap'),
            $stat->value + (int) $activity->payload['gain'],
        );
        $stat->save();
    }
    private function completeJail(ScheduledActivity $activity): void
    {
        $character = Character::whereKey($activity->character_id)->lockForUpdate()->firstOrFail();
        $character->status = CharacterStatus::Active;
        $character->save();
    }
}