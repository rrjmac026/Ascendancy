<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('locations', function (Blueprint $table) {
            // How many characters can live here. Normal houses stay at 1.
            $table->unsignedSmallInteger('capacity')->default(1);
        });

        // One house is no longer always one resident, so the unique index goes.
        // The capacity check now happens in HomeService while the house row is locked.
        Schema::table('characters', function (Blueprint $table) {
            $table->dropForeign(['home_location_id']);
            $table->dropUnique(['home_location_id']);
            $table->index('home_location_id');
            $table->foreign('home_location_id')->references('id')->on('locations')->nullOnDelete();
        });
    }

    public function down(): void
    {
        // Rolling back fails if two characters already share a home.
        Schema::table('characters', function (Blueprint $table) {
            $table->dropForeign(['home_location_id']);
            $table->dropIndex(['home_location_id']);
            $table->unique('home_location_id');
            $table->foreign('home_location_id')->references('id')->on('locations')->nullOnDelete();
        });

        Schema::table('locations', function (Blueprint $table) {
            $table->dropColumn('capacity');
        });
    }
};