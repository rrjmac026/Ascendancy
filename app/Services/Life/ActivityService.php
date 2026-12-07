<?php

namespace App\Services\Life;

use App\Enums\Life\ActivityStatus;
use App\Enums\Life\ActivityType;
use App\Enums\Life\CharacterStatus;
use App\Exceptions\GameRuleException;
use App\Models\Life\Character;
use App\Models\Life\Employment;
use App\Models\Life\ScheduledActivity;
use App\Services\Core\GameSettings;
use Illuminate\Support\Facades\DB;

/** Starts activities. Completion happens later in ActivityProcessor. */
class ActivityService
{
    public function __construct(
        private readonly EnergyService $energy,
        private readonly GameSettings $settings,
    ) {}

    /** Training numbers, with admin overrides applied. Also used by the controller for the page. */
    public function trainingConfig(): array
    {
        return [
            'minutes' => max(1, (int) $this->settings->get('activities.training.minutes', 15)),
            'energy_cost' => max(0, (int) $this->settings->get('activities.training.energy_cost', 10)),
            'gain' => max(1, (int) $this->settings->get('activities.training.gain', 1)),
        ];
    }

    public function startShift(Character $character): ScheduledActivity
    {
        return DB::transaction(function () use ($character) {
            $character = $this->lock($character);
            $this->assertCanAct($character);

            $employment = Employment::with('position')
                ->where('active_character_id', $character->id)
                ->first();
            if (! $employment) {
                throw new GameRuleException('You need a job before you can work a shift.');
            }

            $job = $employment->position;
            $this->energy->spend($character, $job->energy_cost);

            // Wage is snapshotted so a later raise or cut never changes a shift already started.
            return $this->schedule($character, ActivityType::Shift, $job->shift_minutes, [
                'job_position_id' => $job->id,
                'job_name' => $job->name,
                'wage' => $job->wage,
            ]);
        });
    }

    public function startTraining(Character $character, string $stat): ScheduledActivity
    {
        return DB::transaction(function () use ($character, $stat) {
            $character = $this->lock($character);
            $this->assertCanAct($character);

            if (! array_key_exists($stat, config('ascendancy.character.starting_stats'))) {
                throw new GameRuleException('Unknown stat.');
            }

            $current = (int) $character->stats()->where('key', $stat)->value('value');
            if ($current >= (int) config('ascendancy.character.stat_cap')) {
                throw new GameRuleException('That stat is already at its maximum.');
            }

            $cfg = $this->trainingConfig();
            $this->energy->spend($character, $cfg['energy_cost']);

            return $this->schedule($character, ActivityType::Training, $cfg['minutes'], [
                'stat' => $stat,
                'gain' => $cfg['gain'],
            ]);
        });
    }

    /** Lock the character row so two simultaneous requests are serialized. */
    private function lock(Character $character): Character
    {
        return Character::whereKey($character->id)->lockForUpdate()->firstOrFail();
    }

    private function assertCanAct(Character $character): void
    {
        if ($character->status !== CharacterStatus::Active) {
            throw new GameRuleException("You cannot do that while {$character->status->value}.");
        }
        if (ScheduledActivity::where('active_character_id', $character->id)->exists()) {
            throw new GameRuleException('You are already busy with another activity.');
        }
    }

    private function schedule(Character $character, ActivityType $type, int $minutes, array $payload): ScheduledActivity
    {
        return ScheduledActivity::create([
            'character_id' => $character->id,
            'type' => $type,
            'status' => ActivityStatus::Pending,
            'payload' => $payload,
            'starts_at' => now(),
            'due_at' => now()->addMinutes($minutes),
            'active_character_id' => $character->id,
        ]);
    }
}