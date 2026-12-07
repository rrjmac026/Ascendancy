<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::dropIfExists('troop_movements');
        Schema::dropIfExists('faction_reserves');
        Schema::dropIfExists('conflict_events');

        Schema::dropColumns('conflicts', array_values(array_filter(
            ['attacker_troops', 'defender_troops', 'attacker_troops_sent', 'defender_troops_sent', 'last_tick_at'],
            fn ($c) => Schema::hasColumn('conflicts', $c),
        )));

        Schema::dropColumns('conflict_contributions', array_values(array_filter(
            ['actions', 'hp', 'max_hp', 'downed_at'],
            fn ($c) => Schema::hasColumn('conflict_contributions', $c),
        )));
    }

    public function down(): void
    {
        // One-way: the troop and HP systems were removed on purpose.
    }
};