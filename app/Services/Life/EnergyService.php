<?php

namespace App\Services\Life;

use App\Exceptions\GameRuleException;
use App\Models\Life\Character;
use Carbon\Carbon;
use App\Services\Core\GameSettings;

/**
 * Energy regenerates by elapsed-time calculation: no timers, no jobs.
 * Spend/restore inside a transaction with the character row locked.
 */
class EnergyService
{
    public function __construct(private readonly GameSettings $settings) {}

    public function max(): int
    {
        return (int) $this->settings->get('energy.max', 100);
    }

    public function current(Character $character): int
    {
        return $this->snapshot($character)[0];
    }

    /** @return array{0:int,1:Carbon} [energy now, regen clock start] */
    public function snapshot(Character $character): array
    {
        $max = $this->max();
        $interval = max(1, (int) $this->settings->get('energy.regen_interval_seconds', 180));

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

    /** Adds energy (capped at max). Returns how much was actually gained. */
    public function restore(Character $character, int $amount): int
    {
        [$energy, $at] = $this->snapshot($character);

        $new = min($this->max(), $energy + max(0, $amount));

        $character->energy = $new;
        $character->energy_updated_at = $new >= $this->max() ? now() : $at;
        $character->save();

        return $new - $energy;
    }
}