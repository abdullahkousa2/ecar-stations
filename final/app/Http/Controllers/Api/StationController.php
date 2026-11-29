<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SearchStationsRequest;
use App\Models\Pricing;
use App\Models\Station;
use App\Services\StationService;

class StationController extends Controller
{
    public function __construct(protected StationService $stationService) {}

    public function index(SearchStationsRequest $request)
    {
        $stations = $this->stationService->search($request->validated());

        return successResponse('Stations.', ['stations' => $stations]);
    }

    public function show(Station $station)
    {
        abort_if($station->status === 'inactive', 404, 'Station not found.');

        $station->load(['chargers.chargingType', 'chargers.connector'])
                        ->loadCount(['reviews', 'chargers as available_chargers_count' => fn ($q) => $q->where('status', 'available')])
            ->loadAvg('reviews', 'rating');


        return successResponse('Station.', [
            'station' => $station,
            'pricing' => Pricing::all(['current', 'price_per_kwh']),
        ]);
    }

    public function chargers(Station $station)
    {
        abort_if($station->status === 'inactive', 404, 'Station not found.');

                $chargers = $station->chargers()->with(['chargingType', 'connector'])->orderBy('power_kw')->get();

        return successResponse('Station chargers.', ['chargers' => $chargers]);
    }
}
