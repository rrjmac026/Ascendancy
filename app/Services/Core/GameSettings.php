<?php

namespace App\Services\Core;

use App\Models\Core\GameSetting;
use App\Models\User;
use Illuminate\Support\Facades\Cache;

/**
 * Admin overrides first, config/ascendancy.php as the fallback.
 * Only keys listed in definitions() can be changed, always within min/max.
 */
class GameSettings
{
    private const CACHE_KEY = 'game_settings.overrides';

    /** @return array<string, array{label:string, group:string, type:'int'|'float', min:int|float, max:int|float, hint?:string}> */
    public static function definitions(): array
    {
        return [
            // Conflicts
            'conflict.prep_minutes' => ['label' => 'Preparation time (minutes)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 1, 'max' => 1440],
            'conflict.active_minutes' => ['label' => 'Fighting time (minutes)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 1, 'max' => 1440],
            'conflict.cooldown_minutes' => ['label' => 'Declaration cooldown (minutes)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 10080],
            'conflict.shield_minutes' => ['label' => 'Winner shield (minutes)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 10080],
            'conflict.min_members' => ['label' => 'Min active members to declare', 'group' => 'Conflicts', 'type' => 'int', 'min' => 1, 'max' => 100],
            'conflict.declaration_cost' => ['label' => 'Declaration cost', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 100_000_000, 'hint' => 'minor units (100 = 1.00 ASD)'],
            'conflict.action_energy_cost' => ['label' => 'Energy per war action', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 100],
            'conflict.influence_gain' => ['label' => 'Influence gained by winner', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 10000],
            'conflict.influence_loss' => ['label' => 'Influence lost by loser', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 10000],
            'conflict.troop_cost' => ['label' => 'Cost per troop', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 1_000_000, 'hint' => 'minor units (100 = 1.00 ASD)'],
            'conflict.troop_max_recruit' => ['label' => 'Max troops per recruit', 'group' => 'Conflicts', 'type' => 'int', 'min' => 1, 'max' => 10000],
            'conflict.troop_travel_seconds' => ['label' => 'Troop travel time (seconds)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 3600],
            'conflict.troop_casualty_rate' => ['label' => 'Casualty rate per tick', 'group' => 'Conflicts', 'type' => 'float', 'min' => 0.01, 'max' => 0.5, 'hint' => '0.06 = 6% per battle tick'],
            'conflict.tick_seconds' => ['label' => 'Battle tick (seconds)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 5, 'max' => 600],
            'conflict.fight_kill_divisor' => ['label' => 'Fight kill divisor', 'group' => 'Conflicts', 'type' => 'int', 'min' => 1, 'max' => 100, 'hint' => 'kills = fight points / this'],

            // District income
            'district_income.base' => ['label' => 'Base hourly income', 'group' => 'District income', 'type' => 'int', 'min' => 0, 'max' => 100_000_000, 'hint' => 'minor units per hour'],
            'district_income.per_point' => ['label' => 'Income per influence point', 'group' => 'District income', 'type' => 'int', 'min' => 0, 'max' => 1_000_000, 'hint' => 'minor units'],

            // Economy and costs
            'economy.starting_cash' => ['label' => 'Starting cash', 'group' => 'Economy', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units, new characters only'],
            'factions.founding_cost' => ['label' => 'Faction founding cost', 'group' => 'Economy', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units'],
            'business.founding_cost' => ['label' => 'Business founding cost', 'group' => 'Economy', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units'],
            'business.max_per_character' => ['label' => 'Max businesses per character', 'group' => 'Economy', 'type' => 'int', 'min' => 1, 'max' => 20],

            // Energy
            'energy.max' => ['label' => 'Max energy', 'group' => 'Energy', 'type' => 'int', 'min' => 1, 'max' => 1000],
            'energy.regen_interval_seconds' => ['label' => 'Seconds per +1 energy', 'group' => 'Energy', 'type' => 'int', 'min' => 10, 'max' => 3600],
        ];
    }

    /** @return array<string, mixed> */
    private function overrides(): array
    {
        try {
            return Cache::rememberForever(self::CACHE_KEY, fn () => GameSetting::query()->pluck('value', 'key')->all());
        } catch (\Throwable) {
            // Table missing or DB hiccup: behave exactly like plain config.
            return [];
        }
    }

    public function get(string $key, mixed $default = null): mixed
    {
        $overrides = $this->overrides();

        return array_key_exists($key, $overrides)
            ? $overrides[$key]
            : config('ascendancy.'.$key, $default);
    }

    public function set(User $actor, string $key, int|float|string $value): void
    {
        $def = self::definitions()[$key] ?? null;
        abort_if($def === null, 422, 'Unknown setting.');

        $typed = $def['type'] === 'int' ? (int) $value : (float) $value;

        GameSetting::query()->updateOrCreate(
            ['key' => $key],
            ['value' => $typed, 'updated_by' => $actor->id],
        );

        Cache::forget(self::CACHE_KEY);
    }

    public function reset(string $key): void
    {
        GameSetting::query()->where('key', $key)->delete();
        Cache::forget(self::CACHE_KEY);
    }

    /** Rows for the admin page. */
    public function rows(): array
    {
        $overrides = $this->overrides();

        return collect(self::definitions())->map(function (array $def, string $key) use ($overrides) {
            $overridden = array_key_exists($key, $overrides);

            return [
                'key' => $key,
                'label' => $def['label'],
                'group' => $def['group'],
                'type' => $def['type'],
                'min' => $def['min'],
                'max' => $def['max'],
                'hint' => $def['hint'] ?? null,
                'default' => config('ascendancy.'.$key),
                'value' => $overridden ? $overrides[$key] : config('ascendancy.'.$key),
                'overridden' => $overridden,
            ];
        })->values()->all();
    }
}