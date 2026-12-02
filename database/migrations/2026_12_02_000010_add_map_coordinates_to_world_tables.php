<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('districts', function (Blueprint $table) {
            $table->decimal('map_x', 5, 2)->nullable()->after('description');
            $table->decimal('map_y', 5, 2)->nullable()->after('map_x');
            $table->decimal('map_radius', 5, 2)->nullable()->after('map_y');
        });

        Schema::table('locations', function (Blueprint $table) {
            $table->decimal('map_x', 5, 2)->nullable()->after('is_open');
            $table->decimal('map_y', 5, 2)->nullable()->after('map_x');
        });
    }

    public function down(): void
    {
        Schema::table('locations', function (Blueprint $table) {
            $table->dropColumn(['map_x', 'map_y']);
        });

        Schema::table('districts', function (Blueprint $table) {
            $table->dropColumn(['map_x', 'map_y', 'map_radius']);
        });
    }
};