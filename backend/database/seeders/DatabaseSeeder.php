<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call(RolePermissionSeeder::class);
                       $this->call([ConnectorSeeder::class, ChargingTypeSeeder::class, StationSeeder::class, ChargerSeeder::class, PricingSeeder::class]);



        // First super-admin — per spec, this is the ONLY way a super-admin
        // account gets created; no self-registration endpoint exists for it.
        $superAdmin = User::factory()->create([
            'full_name' => 'Super Admin',
            'email' => 'admin@ecarstations.test',
            'phone' => null,
        ]);
        $superAdmin->assignRole('super-admin');
    }
}
