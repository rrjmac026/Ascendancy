<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('characters', function (Blueprint $table) {
            $table->id();
            // One account = one character, enforced by the database.
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('name', 40)->unique();
            $table->foreignId('city_id')->constrained();
            $table->foreignId('district_id')->constrained();
            $table->foreignId('location_id')->nullable()->constrained()->nullOnDelete();
            $table->string('status', 32)->default('active');
            $table->timestamps();

            $table->index('status');
        });

        Schema::create('character_stats', function (Blueprint $table) {
            $table->id();
            $table->foreignId('character_id')->constrained()->cascadeOnDelete();
            $table->string('key', 40);
            $table->unsignedInteger('value')->default(1);
            $table->timestamps();

            $table->unique(['character_id', 'key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('character_stats');
        Schema::dropIfExists('characters');
    }
};