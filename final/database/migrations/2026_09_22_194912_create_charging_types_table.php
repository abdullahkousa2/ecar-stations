<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('charging_types', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->string('name');
            $table->enum('current', ['AC', 'DC']);
            $table->decimal('power_kw', 6, 2);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('charging_types');
    }
};
