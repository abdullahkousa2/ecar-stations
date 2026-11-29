<?php

namespace Database\Seeders;

use App\Models\ChargingType;
use Illuminate\Database\Seeder;

class ChargingTypeSeeder extends Seeder
{
    public function run(): void
    {
        $chargingTypes = [
            ['code' => 'AC_7', 'name' => 'AC Standard', 'current' => 'AC', 'power_kw' => 7],
            ['code' => 'AC_11', 'name' => 'AC Standard', 'current' => 'AC', 'power_kw' => 11],
            ['code' => 'AC_22', 'name' => 'AC Fast', 'current' => 'AC', 'power_kw' => 22],
            ['code' => 'DC_50', 'name' => 'DC Fast', 'current' => 'DC', 'power_kw' => 50],
            ['code' => 'DC_100', 'name' => 'DC Fast', 'current' => 'DC', 'power_kw' => 100],
            ['code' => 'DC_150', 'name' => 'DC Fast', 'current' => 'DC', 'power_kw' => 150],
            ['code' => 'DC_250', 'name' => 'DC Ultra Fast', 'current' => 'DC', 'power_kw' => 250],
        ];

        foreach ($chargingTypes as $chargingType) {
            ChargingType::firstOrCreate(['code' => $chargingType['code']], $chargingType);
        }
    }
}
