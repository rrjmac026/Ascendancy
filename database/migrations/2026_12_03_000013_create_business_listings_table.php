<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('business_listings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('business_id')->constrained()->cascadeOnDelete();
            $table->foreignId('item_definition_id')->constrained('item_definitions')->restrictOnDelete();
            $table->unsignedBigInteger('unit_price'); // minor units
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['business_id', 'item_definition_id']);
            $table->index('is_active');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('business_listings');
    }
};