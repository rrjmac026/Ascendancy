<?php

namespace App\Services\Admin;

use App\Enums\Economy\TransactionType;
use App\Enums\Life\ActivityStatus;
use App\Exceptions\GameRuleException;
use App\Models\Core\AuditLog;
use App\Models\Life\Character;
use App\Models\Life\ScheduledActivity;
use App\Models\User;
use App\Services\Economy\TransferService;
use App\Services\Economy\WalletService;
use App\Services\Life\ActivityProcessor;
use Illuminate\Support\Facades\DB;

class AdminService
{
    public function __construct(
        private readonly ActivityProcessor $processor,
        private readonly TransferService $transfers,
        private readonly WalletService $wallets,
    ) {}

    public function completeActivityNow(User $admin, int $activityId, string $reason): void
    {
        DB::transaction(function () use ($admin, $activityId, $reason) {
            $activity = ScheduledActivity::whereKey($activityId)->lockForUpdate()->first();

            if ($activity === null || $activity->status !== ActivityStatus::Pending) {
                throw new GameRuleException('That activity is not pending.');
            }

            $activity->update(['due_at' => now()->subSecond()]);
            $this->processor->process($activity->id); // same path the scheduler uses

            $this->audit($admin, 'admin.activity.complete', 'scheduled_activity', $activity->id, $reason, [
                'character_id' => $activity->character_id,
                'type' => $activity->type->value,
            ]);
        });
    }

    public function grantMoney(User $admin, string $characterName, int $amount, string $reason, string $key): void
    {
        DB::transaction(function () use ($admin, $characterName, $amount, $reason, $key) {
            $character = Character::where('name', $characterName)->first();
            if ($character === null) {
                throw new GameRuleException('No character with that name.');
            }

            $tx = $this->transfers->mint(
                to: $this->wallets->openFor($character),
                amount: $amount,
                type: TransactionType::AdminAdjustment,
                reason: "Admin grant: {$reason}",
                idempotencyKey: "admin-grant:{$admin->id}:{$key}",
                meta: ['admin_user_id' => $admin->id],
            );

            $this->audit($admin, 'admin.money.grant', 'character', $character->id, $reason, [
                'amount' => $amount,
                'transaction_id' => $tx->id,
            ]);
        });
    }

    private function audit(User $admin, string $action, string $subjectType, int $subjectId, string $reason, array $details): void
    {
        AuditLog::create([
            'actor_user_id' => $admin->id,
            'action' => $action,
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'details' => $details,
            'reason' => $reason,
        ]);
    }
}