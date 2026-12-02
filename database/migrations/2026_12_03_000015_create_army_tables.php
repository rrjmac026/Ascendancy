<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('faction_reserves', function (Blueprint $table) {
            $table->id();
            $table->foreignId('faction_id')->unique()->constrained('factions')->cascadeOnDelete();
            $table->unsignedInteger('troops')->default(0);
            $table->timestamps();
        });

        Schema::create('troop_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conflict_id')->constrained()->cascadeOnDelete();
            $table->foreignId('faction_id')->constrained('factions')->cascadeOnDelete();
            $table->foreignId('sent_by_character_id')->constrained('characters')->cascadeOnDelete();
            $table->unsignedInteger('troops');
            $table->timestamp('arrives_at');
            $table->timestamp('arrived_at')->nullable();
            $table->timestamps();

            $table->index(['conflict_id', 'arrived_at']);
        });

        Schema::table('conflicts', function (Blueprint $table) {
            $table->unsignedInteger('attacker_troops')->default(0);
            $table->unsignedInteger('defender_troops')->default(0);
            $table->unsignedInteger('attacker_troops_sent')->default(0);
            $table->unsignedInteger('defender_troops_sent')->default(0);
            $table->timestamp('last_tick_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('conflicts', function (Blueprint $table) {
            $table->dropColumn(['attacker_troops', 'defender_troops', 'attacker_troops_sent', 'defender_troops_sent', 'last_tick_at']);
        });
        Schema::dropIfExists('troop_movements');
        Schema::dropIfExists('faction_reserves');
    }
};