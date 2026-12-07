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
                    // Training
        'activities.training.minutes' => ['label' => 'Training time (minutes)', 'group' => 'Training', 'type' => 'int', 'min' => 1, 'max' => 1440],
        'activities.training.energy_cost' => ['label' => 'Training energy cost', 'group' => 'Training', 'type' => 'int', 'min' => 0, 'max' => 100],
        'activities.training.gain' => ['label' => 'Stat gain per training', 'group' => 'Training', 'type' => 'int', 'min' => 1, 'max' => 10],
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
        'influence_gain' => 100,         // district influence the winner gains
        'influence_loss' => 50,          // district influence the loser loses
        'process_batch_limit' => 100,
        'max_attempts' => 5,

        // Troops (map war)
        'shield_minutes' => 60,           // after a war ends, the winner can't be attacked for this long/ Testing phase

        // War prize (paid when a war resolves). Members get whatever is left after faction + leader.
        'plunder_percent' => 10,         // % of the loser's treasury the winner takes
        'plunder_max' => 500_000,        // cap on the plunder, minor units (5,000.00 ASD)
        'prize_faction_percent' => 50,   // % of the prize kept by the winning faction's treasury
        'prize_leader_percent' => 10,    // % of the prize paid to the winning faction's leader

        'stake_min' => 0,
        'stake_max' => 5_000_000,

        // Roster war (replaces troops)
        'roster_max' => 10,          // fighters per side
        'power_exponent' => 1.5,     // higher = the stronger side wins more often
        'chance_min' => 5,           // % floor for the underdog
        'chance_max' => 95,
        'power_weights' => ['strength' => 3, 'dexterity' => 2, 'endurance' => 2],

        'inactive_after_minutes' => 60, // no activity for this long = shown as inactive to the leader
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