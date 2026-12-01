<?php

namespace App\Services\Life;

use App\Enums\Life\ActivityStatus;
use App\Enums\Life\EmploymentStatus;
use App\Exceptions\GameRuleException;
use App\Models\Life\Character;
use App\Models\Life\Employment;
use App\Models\Life\JobPosition;
use App\Models\Life\ScheduledActivity;
use Illuminate\Support\Facades\DB;

class EmploymentService
{
    /** @return array<string,array{required:int,current:int}> unmet requirements */
    public function missingRequirements(Character $character, JobPosition $position): array
    {
        $stats = $character->stats()->pluck('value', 'key');
        $missing = [];

        foreach ($position->min_stats ?? [] as $key => $required) {
            $current = (int) ($stats[$key] ?? 0);
            if ($current < $required) {
                $missing[$key] = ['required' => $required, 'current' => $current];
            }
        }

        return $missing;
    }

    public function apply(Character $character, JobPosition $position): Employment
    {
        return DB::transaction(function () use ($character, $position) {
            Character::whereKey($character->id)->lockForUpdate()->firstOrFail();

            if (! $position->is_active) {
                throw new GameRuleException('This position is not available.');
            }
            if (Employment::where('active_character_id', $character->id)->exists()) {
                throw new GameRuleException('You already have a job. Quit it first.');
            }
            if ($this->missingRequirements($character, $position) !== []) {
                throw new GameRuleException('You do not meet the requirements for this job.');
            }

            return Employment::create([
                'character_id' => $character->id,
                'job_position_id' => $position->id,
                'status' => EmploymentStatus::Active,
                'active_character_id' => $character->id,
                'started_at' => now(),
            ]);
        });
    }

    public function quit(Character $character): Employment
    {
        return DB::transaction(function () use ($character) {
            Character::whereKey($character->id)->lockForUpdate()->firstOrFail();

            $employment = Employment::where('active_character_id', $character->id)->first();
            if (! $employment) {
                throw new GameRuleException('You do not have a job.');
            }

            $shiftRunning = ScheduledActivity::where('active_character_id', $character->id)
                ->where('status', ActivityStatus::Pending->value)
                ->where('type', 'shift')
                ->exists();
            if ($shiftRunning) {
                throw new GameRuleException('Finish your current shift before quitting.');
            }

            $employment->update([
                'status' => EmploymentStatus::Quit,
                'active_character_id' => null,
                'ended_at' => now(),
            ]);

            return $employment;
        });
    }
}