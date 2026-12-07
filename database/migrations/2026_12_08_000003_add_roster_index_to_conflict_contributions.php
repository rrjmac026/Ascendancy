<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasIndex('conflict_contributions', 'cc_roster_idx')) {
            return;
        }

        Schema::table('conflict_contributions', function (Blueprint $table) {
            $table->index(['conflict_id', 'faction_id', 'in_roster'], 'cc_roster_idx');
        });
    }

    public function down(): void
    {
        if (! Schema::hasIndex('conflict_contributions', 'cc_roster_idx')) {
            return;
        }

        Schema::table('conflict_contributions', function (Blueprint $table) {
            $table->dropIndex('cc_roster_idx');
        });
    }
};