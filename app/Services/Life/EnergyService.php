<?php

namespace App\Services\Life;

use App\Exceptions\GameRuleException;
use App\Models\Life\Character;
use Carbon\Carbon;

/**
 * Energy regenerates by elapsed-time calculation: no timers, no jobs.
 * Spend inside a transaction with the character row locked.
 */
class EnergyService
{
    public function max(): int
    {
        return (int) config('ascendancy.energy.max');
    }

    public function current(Character $character): int
    {
        return $this->snapshot($character)[0];
    }

    /** @return array{0:int,1:Carbon} [energy now, regen clock start] */
    public function snapshot(Character $character): array
    {
        $max = $this->max();
        $interval = max(1, (int) config('ascendancy.energy.regen_interval_seconds'));

        if ($character->energy >= $max) {
            return [$max, now()];
        }

        $at = $character->energy_updated_at ?? now();
        $gained = intdiv(max(0, now()->timestamp - $at->timestamp), $interval);

        if ($gained === 0) {
            return [$character->energy, $at];
        }

        $energy = min($max, $character->energy + $gained);
        $newAt = $energy >= $max ? now() : $at->copy()->addSeconds($gained * $interval);

        return [$energy, $newAt];
    }

    public function spend(Character $character, int $amount): void
    {
        [$energy, $at] = $this->snapshot($character);

        if ($amount > $energy) {
            throw new GameRuleException("Not enough energy: need {$amount}, you have {$energy}.");
        }

        $character->energy = $energy - $amount;
        $character->energy_updated_at = $at;
        $character->save();
    }
}