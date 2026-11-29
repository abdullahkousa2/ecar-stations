<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('chargers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('station_id')->constrained()->cascadeOnDelete();
            $table->foreignId('charging_type_id')->constrained()->restrictOnDelete();
            $table->foreignId('connector_id')->constrained()->restrictOnDelete();
            $table->string('code')->unique();
            $table->decimal('power_kw', 6, 2);
            $table->enum('status', ['available', 'reserved', 'busy', 'charging_completed', 'maintenance', 'out_of_service'])->default('available');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('chargers');
    }
};
