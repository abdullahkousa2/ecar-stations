<?php

namespace App\Services;

use App\Models\Pricing;
use App\Models\Station;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class StationService
{
    public function search(array $filters): LengthAwarePaginator
    {
        $query = Station::query()
            ->select('stations.*')
            ->withCount([
                'chargers',
                'chargers as available_chargers_count' => fn ($q) => $q->where('status', 'available'),
                'reviews',
            ])
            ->withAvg('reviews', 'rating')
            // Cheapest price per kWh among the station's charger types (AC-only stations are cheaper).
            ->addSelect(['min_price_per_kwh' => Pricing::selectRaw('MIN(pricing.price_per_kwh)')
                ->join('charging_types', 'charging_types.current', '=', 'pricing.current')
                ->join('chargers', 'chargers.charging_type_id', '=', 'charging_types.id')
                ->whereColumn('chargers.station_id', 'stations.id')])
            ->where('status', $filters['status'] ?? 'active');

        if (! empty($filters['search'])) {
            $query->where('name', 'like', '%'.$filters['search'].'%');
        }

        if (! empty($filters['city'])) {
            $query->where('city', $filters['city']);
        }

        $this->applyChargerFilters($query, $filters);

        if (isset($filters['lat'], $filters['lng'])) {
            $query->selectRaw(
                '(6371 * 2 * ASIN(SQRT(
                    POWER(SIN(RADIANS(latitude - ?) / 2), 2) +
                    COS(RADIANS(?)) * COS(RADIANS(latitude)) *
                    POWER(SIN(RADIANS(longitude - ?) / 2), 2)
                ))) AS distance_km',
                [$filters['lat'], $filters['lat'], $filters['lng']]
            );

            if (! empty($filters['radius_km'])) {
                $query->having('distance_km', '<=', $filters['radius_km']);
            }
        }

        match ($filters['sort'] ?? 'name') {
            'distance' => $query->orderBy('distance_km'),
            'availability' => $query->orderByDesc('available_chargers_count'),
            'rating' => $query->orderByDesc('reviews_avg_rating'),
            'price' => $query->orderByRaw('min_price_per_kwh IS NULL')->orderBy('min_price_per_kwh'),
            default => $query->orderBy('name'),
        };

        return $query->paginate(15)->withQueryString();
    }

    protected function applyChargerFilters($query, array $filters): void
    {
        $hasChargerFilter = ! empty($filters['available_only'])
            || ! empty($filters['current'])
            || ! empty($filters['connector_id'])
            || isset($filters['min_power'])
            || isset($filters['max_price']);

        if (! $hasChargerFilter) {
            return;
        }

        $query->whereHas('chargers', function ($q) use ($filters) {
            if (! empty($filters['available_only'])) {
                $q->where('status', 'available');
            }

            if (! empty($filters['connector_id'])) {
                $q->where('connector_id', $filters['connector_id']);
            }

            if (isset($filters['min_power'])) {
                $q->where('power_kw', '>=', $filters['min_power']);
            }

            $currents = null;

            if (! empty($filters['current'])) {
                $currents = [$filters['current']];
            }

            if (isset($filters['max_price'])) {
                $affordable = Pricing::where('price_per_kwh', '<=', $filters['max_price'])->pluck('current')->all();
                $currents = $currents === null ? $affordable : array_intersect($currents, $affordable);
            }

            if ($currents !== null) {
                $q->whereHas('chargingType', fn ($t) => $t->whereIn('current', $currents));
            }
        });
    }
}
