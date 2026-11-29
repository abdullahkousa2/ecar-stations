<?php

namespace Database\Seeders;

use App\Models\Station;
use Illuminate\Database\Seeder;

class StationSeeder extends Seeder
{
    public function run(): void
    {
        $stations = [
            [
                'name' => 'Damascus Downtown Hub',
                'description' => 'Central station serving downtown offices and residents.',
                'address' => 'Shukri Al-Quwatli Street',
                'city' => 'Damascus',
                'latitude' => 33.5138,
                'longitude' => 36.2765,
                'working_hours' => '24/7',
                'facilities' => ['Parking', 'WiFi', 'Restroom', 'Cafe'],
                'contact_info' => '+963900000001',
                'status' => 'active',
            ],
            [
                'name' => 'Mezzeh Charging Station',
                'description' => 'Fast charging stop serving the Mezzeh district.',
                'address' => 'Mezzeh Autostrade',
                'city' => 'Damascus',
                'latitude' => 33.5020,
                'longitude' => 36.2565,
                'working_hours' => '06:00-23:00',
                'facilities' => ['Parking', 'Restroom'],
                'contact_info' => '+963900000002',
                'status' => 'active',
            ],
        ];

        foreach ($stations as $station) {
            Station::firstOrCreate(['name' => $station['name']], $station);
        }
    }
}
