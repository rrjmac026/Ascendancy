<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('businesses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_character_id')->constrained('characters')->restrictOnDelete();
            $table->string('name')->unique();
            $table->string('slug')->unique();
            $table->string('type', 32);
            $table->text('description')->nullable();
            $table->timestamps();

            $table->index('owner_character_id');
        });

        Schema::create('production_recipes', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
            $table->string('business_type', 32);
            $table->unsignedSmallInteger('duration_minutes');
            // [{"item": "scrap-metal", "qty": 5}, ...]
            $table->json('inputs');
            $table->foreignId('output_item_definition_id')->constrained('item_definitions')->restrictOnDelete();
            $table->unsignedSmallInteger('output_quantity');
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index('business_type');
        });

        Schema::create('production_jobs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('recipe_id')->constrained('production_recipes')->restrictOnDelete();
            // pending | completed
            $table->string('status', 16)->default('pending');
            $table->json('payload');
            $table->timestamp('starts_at');
            $table->timestamp('due_at');
            $table->timestamp('processed_at')->nullable();
            $table->unsignedSmallInteger('attempts')->default(0);
            // Equals business_id while pending, NULL otherwise: one running job per business.
            $table->unsignedBigInteger('active_business_id')->nullable()->unique();
            $table->timestamps();

            $table->index(['status', 'due_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('production_jobs');
        Schema::dropIfExists('production_recipes');
        Schema::dropIfExists('businesses');
    }
};