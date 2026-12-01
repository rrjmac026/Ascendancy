<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // NOTE: "jobs" is reserved by Laravel's queue table, so we use job_positions.
        Schema::create('job_positions', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
            $table->text('description')->nullable();
            $table->foreignId('location_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedBigInteger('wage');            // per shift, minor units
            $table->unsignedSmallInteger('shift_minutes');
            $table->unsignedSmallInteger('energy_cost');
            $table->json('min_stats')->nullable();         // {"strength": 2}
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('employments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('character_id')->constrained()->cascadeOnDelete();
            $table->foreignId('job_position_id')->constrained();
            $table->string('status', 16)->default('active');
            // Portable "only one active job" rule: holds the character id while active,
            // NULL afterwards. A unique index on it blocks two active jobs per character.
            $table->unsignedBigInteger('active_character_id')->nullable()->unique();
            $table->dateTime('started_at');
            $table->dateTime('ended_at')->nullable();
            $table->timestamps();

            $table->index('character_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employments');
        Schema::dropIfExists('job_positions');
    }
};