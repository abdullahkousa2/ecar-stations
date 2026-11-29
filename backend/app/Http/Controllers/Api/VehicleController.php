<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreVehicleRequest;
use App\Http\Requests\UpdateVehicleRequest;
use App\Models\Vehicle;
use Illuminate\Http\Request;

class VehicleController extends Controller
{
    public function index(Request $request)
    {
        $vehicles = $request->user()->vehicles()->with('connectors')->orderByDesc('is_default')->latest('id')->paginate(15);

        return successResponse('Vehicles.', ['vehicles' => $vehicles]);
    }

    public function store(StoreVehicleRequest $request)
    {
        if ($request->boolean('is_default')) {
            $request->user()->vehicles()->update(['is_default' => false]);
        }

        $vehicle = $request->user()->vehicles()->create($request->safe()->except('connector_ids'));
        $vehicle->connectors()->sync($request->connector_ids);

        return successResponse('Vehicle created.', ['vehicle' => $vehicle->load('connectors')], 201);
    }

    public function show(Request $request, Vehicle $vehicle)
    {
        abort_if($vehicle->user_id !== $request->user()->id, 403);

        return successResponse('Vehicle.', ['vehicle' => $vehicle->load('connectors')]);
    }

    public function update(UpdateVehicleRequest $request, Vehicle $vehicle)
    {
        abort_if($vehicle->user_id !== $request->user()->id, 403);

        if ($request->boolean('is_default')) {
            $request->user()->vehicles()->update(['is_default' => false]);
        }

        $vehicle->update($request->safe()->except('connector_ids'));

        if ($request->has('connector_ids')) {
            $vehicle->connectors()->sync($request->connector_ids);
        }

        return successResponse('Vehicle updated.', ['vehicle' => $vehicle->load('connectors')]);
    }

    public function destroy(Request $request, Vehicle $vehicle)
    {
        abort_if($vehicle->user_id !== $request->user()->id, 403);

        $vehicle->delete();

        return successResponse('Vehicle deleted.');
    }
}
