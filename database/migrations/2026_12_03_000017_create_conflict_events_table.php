<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('conflict_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conflict_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 12); // battle | fight
            $table->string('side', 10)->nullable();
            $table->foreignId('character_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedInteger('attacker_lost')->default(0);
            $table->unsignedInteger('defender_lost')->default(0);
            $table->timestamp('created_at')->useCurrent();

            $table->index(['conflict_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('conflict_events');
    }
};