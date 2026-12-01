<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('currencies', function (Blueprint $table) {
            $table->id();
            $table->string('code', 3)->unique();
            $table->string('name');
            $table->string('symbol', 8);
            $table->unsignedTinyInteger('minor_unit_digits')->default(2);
            $table->timestamps();
        });

        Schema::create('wallets', function (Blueprint $table) {
            $table->id();
            $table->string('owner_type', 40); // character, business, faction...
            $table->unsignedBigInteger('owner_id');
            $table->foreignId('currency_id')->constrained();
            $table->bigInteger('balance')->default(0);   // minor units
            $table->bigInteger('reserved')->default(0);  // held funds (escrow, bids)
            $table->timestamps();

            $table->unique(['owner_type', 'owner_id', 'currency_id']);
        });

        // Portable CHECK constraints (MySQL 8.0.16+ and PostgreSQL).
        DB::statement('ALTER TABLE wallets ADD CONSTRAINT wallets_balance_non_negative CHECK (balance >= 0)');
        DB::statement('ALTER TABLE wallets ADD CONSTRAINT wallets_reserved_valid CHECK (reserved >= 0 AND reserved <= balance)');

        Schema::create('financial_transactions', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('currency_id')->constrained();
            $table->foreignId('from_wallet_id')->nullable()->constrained('wallets'); // null = money created
            $table->foreignId('to_wallet_id')->nullable()->constrained('wallets');   // null = money destroyed
            $table->unsignedBigInteger('amount');
            $table->string('type', 32);
            $table->string('reason');
            $table->foreignId('actor_character_id')->nullable()->constrained('characters')->nullOnDelete();
            $table->string('idempotency_key', 120)->unique();
            $table->bigInteger('from_balance_after')->nullable();
            $table->bigInteger('to_balance_after')->nullable();
            $table->json('meta')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['from_wallet_id', 'created_at']);
            $table->index(['to_wallet_id', 'created_at']);
            $table->index('type');
        });

        DB::statement('ALTER TABLE financial_transactions ADD CONSTRAINT financial_transactions_amount_positive CHECK (amount > 0)');
    }

    public function down(): void
    {
        Schema::dropIfExists('financial_transactions');
        Schema::dropIfExists('wallets');
        Schema::dropIfExists('currencies');
    }
};