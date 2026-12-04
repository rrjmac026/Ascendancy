<?php

return [
    'world' => [
        'starting_city' => 'port-meridian',
        'starting_district' => 'riverside',
    ],

    'economy' => [
        'default_currency' => 'ASD',
        'starting_cash' => 50_000, // minor units => 500.00
    ],

    'character' => [
        'starting_stats' => [
            'strength' => 1,
            'endurance' => 1,
            'dexterity' => 1,
            'intelligence' => 1,
            'charisma' => 1,
        ],
        'stat_cap' => 100,
    ],

    'energy' => [
        'max' => 100,
        'regen_interval_seconds' => 180, // +1 energy every 3 minutes
    ],

    'inventory' => [
        'character_slots' => 20, // distinct item types a character can carry
    ],

    'activities' => [
        'training' => [
            'minutes' => 15,
            'energy_cost' => 10,
            'gain' => 1,
        ],
        // Max pending activities processed per scheduler run (bounded catch-up).
        'process_batch_limit' => 500,
        'max_attempts' => 5,
    ],

    'factions' => [
        'founding_cost' => 500_000, // minor units (5,000.00 ASD)
    ],

    'business' => [
        'founding_cost' => 150_000, // minor units (1,500.00 ASD)
        'max_per_character' => 2,
        'inventory_slots' => 30, // distinct item types a business can store
        'process_batch_limit' => 200,
        'max_attempts' => 5,
    ],

    'conflict' => [
        'declaration_cost' => 100_000,   // minor units (1,000.00 ASD), burned from the faction treasury
        'prep_minutes' => 1,             // time before fighting starts
        'active_minutes' => 5,          // length of the fighting phase
        'cooldown_minutes' => 60,         // between declarations by the same faction
        'min_members' => 1,              // active members needed to declare (raise for live play)
        'action_energy_cost' => 10,      // energy per war action
        'influence_gain' => 100,         // district influence the winner gains
        'influence_loss' => 50,          // district influence the loser loses
        'influence_weight_divisor' => 4, // existing influence counts for 1/4 in the final tally
        'process_batch_limit' => 100,
        'max_attempts' => 5,

        // Troops (map war)
        'troop_cost' => 5_000,           // minor units per troop (50.00 ASD), burned from the faction treasury
        'troop_max_recruit' => 100,      // troops per recruit action
        'troop_travel_seconds' => 60,    // time for troops to reach the district
        'troop_weight' => 3,             // each surviving troop adds this much to the final tally
        'fight_kill_divisor' => 5,       // each war action kills (points / this) enemy troops        
        'shield_minutes' => 60,           // after a war ends, the winner can't be attacked for this long/ Testing phase
        'troop_casualty_rate' => 0.06,   // share of a side's troops killed per battle tick (randomised 70-130%)
        'tick_seconds' => 10,            // one battle round every 10 seconds, so dots keep dying
        'max_catchup_ticks' => 120,
    ],

    'district_income' => [
        'base' => 10_000,
        'per_point' => 100,
        'influence_cap' => 500,  // max influence one faction can hold in one district
        'decay' => 5,            // influence lost per hour in every district not at war
    ],

    'crime' => [
        'bail_per_minute' => 1_000, // minor units (10.00 ASD per remaining minute)
        'crimes' => [
            'pickpocket' => ['name' => 'Pickpocket a tourist', 'stat' => 'dexterity', 'energy' => 5, 'base_chance' => 55, 'min' => 2_000, 'max' => 6_000, 'jail_minutes' => 2],
            'shoplift' => ['name' => 'Shoplift from a store', 'stat' => 'charisma', 'energy' => 8, 'base_chance' => 45, 'min' => 5_000, 'max' => 12_000, 'jail_minutes' => 4],
            'burglary' => ['name' => 'Burgle a house', 'stat' => 'intelligence', 'energy' => 15, 'base_chance' => 35, 'min' => 15_000, 'max' => 40_000, 'jail_minutes' => 8],
            'armed_robbery' => ['name' => 'Armed robbery', 'stat' => 'strength', 'energy' => 25, 'base_chance' => 30, 'min' => 50_000, 'max' => 120_000, 'jail_minutes' => 15],
        ],
    ],
];