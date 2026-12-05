<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('factions', function (Blueprint $t) {
            $t->unsignedBigInteger('war_stake')->nullable();
        });
        Schema::table('conflicts', function (Blueprint $t) {
            $t->unsignedBigInteger('stake')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('factions', fn (Blueprint $t) => $t->dropColumn('war_stake'));
        Schema::table('conflicts', fn (Blueprint $t) => $t->dropColumn('stake'));
    }
};