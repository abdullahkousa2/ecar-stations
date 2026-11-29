<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreStationRequest;
use App\Http\Requests\Admin\UpdateStationRequest;
use App\Models\ChargingSession;
use App\Models\Reservation;
use App\Models\Station;
use Illuminate\Http\Request;

class AdminStationController extends Controller
{
    public function index(Request $request)
    {
        $stations = Station::withCount([
                'chargers',
                'chargers as available_chargers_count' => fn ($q) => $q->where('status', 'available'),
            ])
            ->when($request->search, fn ($q, $search) => $q->where('name', 'like', "%{$search}%"))
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        return successResponse('Stations.', ['stations' => $stations]);
    }

    public function store(StoreStationRequest $request)
    {
        $station = Station::create($request->validated());

        return successResponse('Station created.', ['station' => $station->fresh()], 201);
    }

    public function show(Station $station)
    {
        $station->load(['chargers.chargingType', 'chargers.connector'])->loadCount('chargers');

        return successResponse('Station.', ['station' => $station]);
    }

    public function update(UpdateStationRequest $request, Station $station)
    {
        $station->update($request->validated());

        return successResponse('Station updated.', ['station' => $station]);
    }

    public function destroy(Station $station)
    {
        $hasHistory = ChargingSession::where('station_id', $station->id)->exists()
            || Reservation::where('station_id', $station->id)->exists();

        abort_if($hasHistory, 422, 'This station has charging or reservation history. Set its status to inactive instead.');

        $station->delete();

        return successResponse('Station deleted.');
    }
}
