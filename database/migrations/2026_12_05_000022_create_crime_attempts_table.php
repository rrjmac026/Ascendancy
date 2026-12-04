<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('crime_attempts')) {
            return;
        }

        Schema::create('crime_attempts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('character_id')->constrained()->cascadeOnDelete();
            $table->string('crime');
            $table->string('idempotency_key', 80);
            $table->boolean('success');
            $table->unsignedBigInteger('payout')->default(0);
            $table->unsignedInteger('jail_minutes')->default(0);
            $table->timestamp('created_at')->useCurrent();

            $table->unique(['character_id', 'idempotency_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('crime_attempts');
    }
};