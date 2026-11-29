<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Amounts are stored as positive numbers, so an admin adjustment that removed
 * money looked the same as one that added money. `direction` makes it explicit.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('wallet_transactions', function (Blueprint $table) {
            $table->enum('direction', ['credit', 'debit'])->default('credit')->after('type');
        });

        DB::table('wallet_transactions')->where('type', 'charging_payment')->update(['direction' => 'debit']);
    }

    public function down(): void
    {
        Schema::table('wallet_transactions', function (Blueprint $table) {
            $table->dropColumn('direction');
        });
    }
};
