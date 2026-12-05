<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('conflict_contributions', function (Blueprint $table) {
            $table->unsignedInteger('hp')->nullable()->after('actions');
            $table->unsignedInteger('max_hp')->nullable()->after('hp');
            $table->timestamp('downed_at')->nullable()->after('max_hp');
        });
    }

    public function down(): void
    {
        Schema::table('conflict_contributions', function (Blueprint $table) {
            $table->dropColumn(['hp', 'max_hp', 'downed_at']);
        });
    }
};