<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('conflict_contributions', function (Blueprint $table) {
            $table->timestamp('joined_at')->nullable();
            $table->boolean('in_roster')->default(true);
        });
    }

    public function down(): void
    {
        Schema::table('conflict_contributions', function (Blueprint $table) {
            $table->dropColumn(['joined_at', 'in_roster']);
        });
    }
};