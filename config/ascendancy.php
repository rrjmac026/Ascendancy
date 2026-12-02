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
];