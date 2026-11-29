<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Station;
use Illuminate\Http\Request;

class FavoriteController extends Controller
{
    public function index(Request $request)
    {
        $stations = $request->user()->favoriteStations()
            ->withCount(['chargers as available_chargers_count' => fn ($q) => $q->where('status', 'available')])
            ->withAvg('reviews', 'rating')
            ->orderByPivot('created_at', 'desc')
            ->get();

        return successResponse('Favorite stations.', ['stations' => $stations]);
    }

    public function store(Request $request, Station $station)
    {
        abort_if($station->status === 'inactive', 404, 'Station not found.');

        $request->user()->favoriteStations()->syncWithoutDetaching([$station->id]);

        return successResponse('Station added to favorites.');
    }

    public function destroy(Request $request, Station $station)
    {
        $request->user()->favoriteStations()->detach($station->id);

        return successResponse('Station removed from favorites.');
    }
}
