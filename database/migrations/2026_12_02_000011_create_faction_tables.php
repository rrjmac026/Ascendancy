<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('factions', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->string('slug')->unique();
            $table->string('type', 32);
            $table->text('description')->nullable();
            $table->foreignId('founder_character_id')->constrained('characters')->restrictOnDelete();
            $table->timestamps();

            $table->index('type');
        });

        Schema::create('faction_ranks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('faction_id')->constrained()->cascadeOnDelete();
            $table->string('name', 32);
            $table->unsignedSmallInteger('level');
            $table->json('permissions');
            $table->timestamps();

            $table->unique(['faction_id', 'name']);
        });

        Schema::create('faction_memberships', function (Blueprint $table) {
            $table->id();
            $table->foreignId('faction_id')->constrained()->cascadeOnDelete();
            $table->foreignId('character_id')->constrained()->cascadeOnDelete();
            $table->foreignId('rank_id')->nullable()->constrained('faction_ranks')->nullOnDelete();
            // pending | active | left | kicked | rejected | cancelled
            $table->string('status', 16)->default('pending');
            // Equals character_id while pending/active, NULL otherwise.
            // The unique index means a character can hold only one pending/active membership.
            $table->unsignedBigInteger('active_character_id')->nullable()->unique();
            $table->timestamp('applied_at')->nullable();
            $table->timestamp('joined_at')->nullable();
            $table->timestamp('left_at')->nullable();
            $table->timestamps();

            $table->index(['faction_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('faction_memberships');
        Schema::dropIfExists('faction_ranks');
        Schema::dropIfExists('factions');
    }
};