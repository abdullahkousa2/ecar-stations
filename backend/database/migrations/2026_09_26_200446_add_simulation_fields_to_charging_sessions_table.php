<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('charging_sessions', function (Blueprint $table) {
            $table->decimal('current_soc', 5, 2)->nullable()->after('target_soc');
            $table->timestamp('departed_at')->nullable()->after('end_time');
            $table->timestamp('overstay_notified_at')->nullable()->after('departed_at');
        });

        DB::statement('UPDATE charging_sessions cs JOIN vehicles v ON v.id = cs.vehicle_id
            SET cs.current_soc = LEAST(cs.start_soc + cs.energy_consumed_kwh / v.battery_capacity_kwh * 100, cs.target_soc)');

        DB::table('charging_sessions')->where('status', 'completed')->update(['departed_at' => DB::raw('end_time')]);
    }

    public function down(): void
    {
        Schema::table('charging_sessions', function (Blueprint $table) {
            $table->dropColumn(['current_soc', 'departed_at', 'overstay_notified_at']);
        });
    }
};
