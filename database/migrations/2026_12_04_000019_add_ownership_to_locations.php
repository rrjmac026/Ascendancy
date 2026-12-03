<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('locations', function (Blueprint $table) {
            // null price = not for sale. Money is in minor units.
            $table->unsignedBigInteger('price')->nullable();
            // Owner is a Character or a Faction (polymorphic, same style as wallets).
            $table->string('owner_type')->nullable();
            $table->unsignedBigInteger('owner_id')->nullable();
            // What the owner uses it for: 'hq' (factions only) or 'business'.
            $table->string('purpose', 16)->nullable();
            $table->timestamp('purchased_at')->nullable();

            $table->index(['owner_type', 'owner_id']);
        });
    }

    public function down(): void
    {
        Schema::table('locations', function (Blueprint $table) {
            $table->dropIndex(['owner_type', 'owner_id']);
            $table->dropColumn(['price', 'owner_type', 'owner_id', 'purpose', 'purchased_at']);
        });
    }
};