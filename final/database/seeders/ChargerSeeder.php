<?php

namespace Database\Seeders;

use App\Models\Charger;
use App\Models\ChargingType;
use App\Models\Connector;
use App\Models\Station;
use Illuminate\Database\Seeder;

class ChargerSeeder extends Seeder
{
    public function run(): void
    {
        $downtown = Station::where('name', 'Damascus Downtown Hub')->firstOrFail();
        $mezzeh = Station::where('name', 'Mezzeh Charging Station')->firstOrFail();

        $types = ChargingType::pluck('id', 'code');
        $type2 = Connector::where('name', 'Type 2')->value('id');
        $ccs2 = Connector::where('name', 'CCS2')->value('id');
        $chademo = Connector::where('name', 'CHAdeMO')->value('id');

        $chargers = [
            ['code' => 'AC-07-T2', 'type' => 'AC_7', 'connector_id' => $type2, 'power_kw' => 7, 'station_id' => $downtown->id],
            ['code' => 'AC-11-T2', 'type' => 'AC_11', 'connector_id' => $type2, 'power_kw' => 11, 'station_id' => $downtown->id],
            ['code' => 'AC-22-T2', 'type' => 'AC_22', 'connector_id' => $type2, 'power_kw' => 22, 'station_id' => $downtown->id],
            ['code' => 'DC-50-CCS', 'type' => 'DC_50', 'connector_id' => $ccs2, 'power_kw' => 50, 'station_id' => $downtown->id],
            ['code' => 'DC-100-CCS', 'type' => 'DC_100', 'connector_id' => $ccs2, 'power_kw' => 100, 'station_id' => $downtown->id],
            ['code' => 'DC-150-CCS', 'type' => 'DC_150', 'connector_id' => $ccs2, 'power_kw' => 150, 'station_id' => $mezzeh->id],
            ['code' => 'DC-250-CCS', 'type' => 'DC_250', 'connector_id' => $ccs2, 'power_kw' => 250, 'station_id' => $mezzeh->id],
            ['code' => 'DC-50-CHA', 'type' => 'DC_50', 'connector_id' => $chademo, 'power_kw' => 50, 'station_id' => $mezzeh->id],
            ['code' => 'DC-100-CHA', 'type' => 'DC_100', 'connector_id' => $chademo, 'power_kw' => 100, 'station_id' => $mezzeh->id],
        ];

        foreach ($chargers as $charger) {
            Charger::firstOrCreate(
                ['code' => $charger['code']],
                [
                    'station_id' => $charger['station_id'],
                    'charging_type_id' => $types[$charger['type']],
                    'connector_id' => $charger['connector_id'],
                    'power_kw' => $charger['power_kw'],
                    'status' => 'available',
                ]
            );
        }
    }
}
