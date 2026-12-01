<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('scheduled_activities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('character_id')->constrained()->cascadeOnDelete();
            $table->string('type', 32);
            $table->string('status', 16)->default('pending');
            $table->json('payload')->nullable();
            $table->dateTime('starts_at');
            $table->dateTime('due_at');
            $table->dateTime('processed_at')->nullable();
            $table->unsignedTinyInteger('attempts')->default(0);
            // One running activity per character (same trick as employments).
            $table->unsignedBigInteger('active_character_id')->nullable()->unique();
            $table->timestamps();

            $table->index(['status', 'due_at']);
            $table->index('character_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('scheduled_activities');
    }
};