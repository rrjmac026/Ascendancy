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
            'conflict.shield_minutes' => ['label' => 'Loser shield (minutes)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 10080],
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
            'conflict.hp_base' => ['label' => 'Player war HP (base)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 1, 'max' => 10000],
            'conflict.hp_per_endurance' => ['label' => 'Player war HP per endurance', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 1000],
            'conflict.player_troop_damage' => ['label' => 'Player damage per enemy troop per tick', 'group' => 'Conflicts', 'type' => 'float', 'min' => 0, 'max' => 5, 'hint' => '0.05 = 100 enemy troops deal 5 damage per tick'],
            'conflict.player_hit_divisor' => ['label' => 'Fight hit damage divisor', 'group' => 'Conflicts', 'type' => 'int', 'min' => 1, 'max' => 100, 'hint' => 'damage to an enemy player = fight points / this'],
            'conflict.plunder_percent' => ['label' => 'War prize: plunder from loser (%)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 100, 'hint' => '% of the loser treasury taken by the winner'],
            'conflict.plunder_max' => ['label' => 'War prize: max plunder', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units (100 = 1.00 ASD)'],
            'conflict.prize_faction_percent' => ['label' => 'War prize: faction share (%)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 100, 'hint' => 'kept in the winner treasury'],
            'conflict.prize_leader_percent' => ['label' => 'War prize: leader share (%)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 100, 'hint' => 'members get the rest'],
            'conflict.stake_min' => ['label' => 'War stake: minimum', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units'],
            'conflict.stake_max' => ['label' => 'War stake: maximum', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units'],
            'conflict.roster_max' => ['label' => 'Max fighters per side', 'group' => 'Conflicts', 'type' => 'int', 'min' => 1, 'max' => 100],
            'conflict.power_exponent' => ['label' => 'Power sharpness', 'group' => 'Conflicts', 'type' => 'float', 'min' => 1, 'max' => 4, 'hint' => '1 = proportional odds, higher = stronger side wins more often'],
            'conflict.chance_min' => ['label' => 'Underdog min win chance (%)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 0, 'max' => 50],
            'conflict.chance_max' => ['label' => 'Favorite max win chance (%)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 50, 'max' => 100],
            'conflict.inactive_after_minutes' => ['label' => 'Inactive after (minutes)', 'group' => 'Conflicts', 'type' => 'int', 'min' => 1, 'max' => 10080, 'hint' => 'leader sees members as inactive after this long offline'],
            // District income
            'district_income.base' => ['label' => 'Base hourly income', 'group' => 'District income', 'type' => 'int', 'min' => 0, 'max' => 100_000_000, 'hint' => 'minor units per hour'],
            'district_income.per_point' => ['label' => 'Income per influence point', 'group' => 'District income', 'type' => 'int', 'min' => 0, 'max' => 1_000_000, 'hint' => 'minor units'],
            'district_income.influence_cap' => ['label' => 'Influence cap per district', 'group' => 'District income', 'type' => 'int', 'min' => 50, 'max' => 100000],
            'district_income.decay' => ['label' => 'Influence decay per hour', 'group' => 'District income', 'type' => 'int', 'min' => 0, 'max' => 1000, 'hint' => '0 = no decay'],
            
            // Economy and costs
            'economy.starting_cash' => ['label' => 'Starting cash', 'group' => 'Economy', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units, new characters only'],
            'factions.founding_cost' => ['label' => 'Faction founding cost', 'group' => 'Economy', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units'],
            'business.founding_cost' => ['label' => 'Business founding cost', 'group' => 'Economy', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units'],
            'business.max_per_character' => ['label' => 'Max businesses per character', 'group' => 'Economy', 'type' => 'int', 'min' => 1, 'max' => 20],

            // Energy
            'energy.max' => ['label' => 'Max energy', 'group' => 'Energy', 'type' => 'int', 'min' => 1, 'max' => 1000],
            'energy.regen_interval_seconds' => ['label' => 'Seconds per +1 energy', 'group' => 'Energy', 'type' => 'int', 'min' => 10, 'max' => 3600],
            // Training
            'activities.training.minutes' => ['label' => 'Training time (minutes)', 'group' => 'Training', 'type' => 'int', 'min' => 1, 'max' => 1440],
            'activities.training.energy_cost' => ['label' => 'Training energy cost', 'group' => 'Training', 'type' => 'int', 'min' => 0, 'max' => 100],
            'activities.training.gain' => ['label' => 'Stat gain per training', 'group' => 'Training', 'type' => 'int', 'min' => 1, 'max' => 10],

            'crime.bail_per_minute' => ['label' => 'Bail per remaining minute', 'group' => 'Crime', 'type' => 'int', 'min' => 0, 'max' => 1_000_000, 'hint' => 'minor units (1000 = 10.00 ASD)'],
        ] + self::crimeDefinitions();
    }

        /** One group of editable values per crime, built from the config. */
    private static function crimeDefinitions(): array
    {
        $out = [];

        foreach (config('ascendancy.crime.crimes', []) as $slug => $c) {
            $p = "crime.crimes.{$slug}.";
            $n = $c['name'];

            $out[$p.'jail_minutes'] = ['label' => "{$n}: jail (minutes)", 'group' => 'Crime', 'type' => 'int', 'min' => 1, 'max' => 1440];
            $out[$p.'base_chance'] = ['label' => "{$n}: base chance (%)", 'group' => 'Crime', 'type' => 'int', 'min' => 0, 'max' => 100, 'hint' => 'before the stat bonus; final odds stay 5-95%'];
            $out[$p.'energy'] = ['label' => "{$n}: energy cost", 'group' => 'Crime', 'type' => 'int', 'min' => 0, 'max' => 100];
            $out[$p.'min'] = ['label' => "{$n}: min reward", 'group' => 'Crime', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units'];
            $out[$p.'max'] = ['label' => "{$n}: max reward", 'group' => 'Crime', 'type' => 'int', 'min' => 0, 'max' => 1_000_000_000, 'hint' => 'minor units'];
        }

        $out['crime.bail_per_minute'] = ['label' => 'Bail per remaining minute', 'group' => 'Crime', 'type' => 'int', 'min' => 0, 'max' => 1_000_000, 'hint' => 'minor units (1000 = 10.00 ASD)'];

        return $out;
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

        $pair = [
            'conflict.prize_faction_percent' => 'conflict.prize_leader_percent',
            'conflict.prize_leader_percent' => 'conflict.prize_faction_percent',
        ];
        if (isset($pair[$key])) {
            abort_if($typed + (int) $this->get($pair[$key]) > 100, 422, 'Faction share + leader share cannot go over 100%.');
        }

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