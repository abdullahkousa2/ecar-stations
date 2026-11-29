<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
        public function up(): void
    {
        Schema::create('connectors', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->enum('charging_current', ['AC', 'DC']);
            $table->decimal('max_power_kw', 6, 2);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('connectors');
    }

};
