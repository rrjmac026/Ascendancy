<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conflicts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('attacker_faction_id')->constrained('factions')->restrictOnDelete();
            $table->foreignId('defender_faction_id')->constrained('factions')->restrictOnDelete();
            $table->foreignId('district_id')->constrained('districts')->restrictOnDelete();
            $table->foreignId('declared_by_character_id')->constrained('characters')->restrictOnDelete();
            // preparation | active | resolved
            $table->string('status', 16)->default('preparation');
            $table->string('idempotency_key')->unique();
            $table->unsignedBigInteger('attacker_score')->default(0);
            $table->unsignedBigInteger('defender_score')->default(0);
            $table->foreignId('winner_faction_id')->nullable()->constrained('factions')->nullOnDelete();
            $table->timestamp('starts_at'); // preparation ends, fighting begins
            $table->timestamp('ends_at');   // fighting ends, conflict is resolved
            $table->timestamp('resolved_at')->nullable();
            $table->unsignedSmallInteger('attempts')->default(0);
            $table->json('summary')->nullable();
            // Equals district_id while the conflict is open, NULL once resolved: one open conflict per district.
            $table->unsignedBigInteger('active_district_id')->nullable()->unique();
            $table->timestamps();

            $table->index(['status', 'starts_at']);
            $table->index(['status', 'ends_at']);
        });

        Schema::create('conflict_contributions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conflict_id')->constrained()->cascadeOnDelete();
            $table->foreignId('faction_id')->constrained('factions')->restrictOnDelete();
            $table->foreignId('character_id')->constrained('characters')->cascadeOnDelete();
            $table->unsignedBigInteger('points')->default(0);
            $table->unsignedInteger('actions')->default(0);
            $table->timestamps();

            $table->unique(['conflict_id', 'character_id']);
        });

        Schema::create('district_influence', function (Blueprint $table) {
            $table->id();
            $table->foreignId('district_id')->constrained('districts')->cascadeOnDelete();
            $table->foreignId('faction_id')->constrained('factions')->cascadeOnDelete();
            $table->unsignedBigInteger('points')->default(0);
            $table->timestamps();

            $table->unique(['district_id', 'faction_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('district_influence');
        Schema::dropIfExists('conflict_contributions');
        Schema::dropIfExists('conflicts');
    }
};