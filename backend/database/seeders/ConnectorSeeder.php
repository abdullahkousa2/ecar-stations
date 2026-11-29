<?php

namespace Database\Seeders;

use App\Models\Connector;
use Illuminate\Database\Seeder;

class ConnectorSeeder extends Seeder
{
    public function run(): void
    {
        $connectors = [
            ['name' => 'Type 2', 'charging_current' => 'AC', 'max_power_kw' => 22],
            ['name' => 'CCS2', 'charging_current' => 'DC', 'max_power_kw' => 350],
            ['name' => 'CHAdeMO', 'charging_current' => 'DC', 'max_power_kw' => 150],
        ];

        foreach ($connectors as $connector) {
            Connector::firstOrCreate(['name' => $connector['name']], $connector);
        }
    }
}
