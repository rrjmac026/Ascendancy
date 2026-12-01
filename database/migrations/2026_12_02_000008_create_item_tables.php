<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('item_definitions', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('category', 32);
            $table->unsignedBigInteger('base_price');        // minor units
            $table->unsignedInteger('max_stack')->default(99); // max carried per item type
            $table->boolean('is_tradable')->default(true);
            $table->json('effects')->nullable();             // {"energy": 25}
            $table->string('cooldown_key', 40)->nullable();  // items sharing a key share a cooldown
            $table->unsignedInteger('cooldown_seconds')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index('category');
        });

        // Polymorphic owner: characters now, businesses and factions later.
        // Each item type takes one slot; quantity is capped by item_definitions.max_stack.
        Schema::create('inventory_items', function (Blueprint $table) {
            $table->id();
            $table->string('owner_type', 40);
            $table->unsignedBigInteger('owner_id');
            $table->foreignId('item_definition_id')->constrained();
            $table->unsignedInteger('quantity');
            $table->timestamps();

            $table->unique(['owner_type', 'owner_id', 'item_definition_id'], 'inventory_owner_item_unique');
            $table->index(['owner_type', 'owner_id']);
        });

        DB::statement('ALTER TABLE inventory_items ADD CONSTRAINT inventory_items_quantity_positive CHECK (quantity > 0)');

        // Immutable audit trail of every inventory change.
        Schema::create('inventory_movements', function (Blueprint $table) {
            $table->id();
            $table->string('owner_type', 40);
            $table->unsignedBigInteger('owner_id');
            $table->foreignId('item_definition_id')->constrained();
            $table->integer('delta');                    // signed: + gained, - lost
            $table->unsignedInteger('quantity_after');
            $table->string('reason', 64);
            $table->json('meta')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['owner_type', 'owner_id', 'id']);
            $table->index('item_definition_id');
        });

        Schema::create('character_cooldowns', function (Blueprint $table) {
            $table->id();
            $table->foreignId('character_id')->constrained()->cascadeOnDelete();
            $table->string('cooldown_key', 40);
            $table->dateTime('expires_at');
            $table->timestamps();

            $table->unique(['character_id', 'cooldown_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('character_cooldowns');
        Schema::dropIfExists('inventory_movements');
        Schema::dropIfExists('inventory_items');
        Schema::dropIfExists('item_definitions');
    }
};