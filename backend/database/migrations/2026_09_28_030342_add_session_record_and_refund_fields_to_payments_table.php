<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table) {
            // A session's payment record is opened (pending) before the driver picks a method.
            $table->enum('method', ['wallet', 'cash', 'stripe'])->nullable()->change();
            $table->timestamp('refunded_at')->nullable()->after('paid_at');
            $table->string('refund_reason')->nullable()->after('refunded_at');
            $table->string('refund_reference')->nullable()->after('refund_reason');
        });

        // Every completed session gets a payment record (FR-082) — backfill the ones that have none.
        $sessions = DB::table('charging_sessions')
            ->where('status', 'completed')
            ->whereNotExists(fn ($q) => $q->select(DB::raw(1))->from('payments')
                ->whereColumn('payments.charging_session_id', 'charging_sessions.id'))
            ->get(['id', 'user_id', 'total_cost', 'end_time']);

        foreach ($sessions as $session) {
            $free = (float) $session->total_cost <= 0;

            DB::table('payments')->insert([
                'user_id' => $session->user_id,
                'charging_session_id' => $session->id,
                'type' => 'charging',
                'amount' => $session->total_cost,
                'method' => null,
                'status' => $free ? 'paid' : 'pending',
                'paid_at' => $free ? $session->end_time : null,
                'created_at' => $session->end_time ?? now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        DB::table('payments')->whereNull('method')->delete();

        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn(['refunded_at', 'refund_reason', 'refund_reference']);
            $table->enum('method', ['wallet', 'cash', 'stripe'])->nullable(false)->change();
        });
    }
};
