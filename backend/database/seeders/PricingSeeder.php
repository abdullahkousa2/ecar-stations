<?php

namespace Database\Seeders;

use App\Models\Pricing;
use Illuminate\Database\Seeder;

class PricingSeeder extends Seeder
{
    public function run(): void
    {
        $prices = [
            ['current' => 'AC', 'price_per_kwh' => 0.25],
            ['current' => 'DC', 'price_per_kwh' => 0.40],
        ];

        foreach ($prices as $price) {
            Pricing::firstOrCreate(['current' => $price['current']], $price);
        }
    }
}
