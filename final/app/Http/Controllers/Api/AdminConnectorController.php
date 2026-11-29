<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Connector;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminConnectorController extends Controller
{
    public function index()
    {
        $connectors = Connector::withCount(['chargers', 'vehicles'])->orderBy('id')->get();

        return successResponse('Connectors.', ['connectors' => $connectors]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:50', 'unique:connectors,name'],
            'charging_current' => ['required', 'in:AC,DC'],
            'max_power_kw' => ['required', 'numeric', 'min:1', 'max:400'],
            'status' => ['sometimes', 'in:active,inactive'],
        ]);

        $connector = Connector::create($data);

        return successResponse('Connector created.', ['connector' => $connector->fresh()], 201);
    }

    public function update(Request $request, Connector $connector)
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:50', Rule::unique('connectors', 'name')->ignore($connector->id)],
            'charging_current' => ['sometimes', 'in:AC,DC'],
            'max_power_kw' => ['sometimes', 'numeric', 'min:1', 'max:400'],
            'status' => ['sometimes', 'in:active,inactive'],
        ]);

        abort_if(
            isset($data['charging_current']) && $data['charging_current'] !== $connector->charging_current && $connector->chargers()->exists(),
            422,
            'Chargers use this connector — its current type (AC/DC) cannot change.'
        );

        $connector->update($data);

        return successResponse('Connector updated.', ['connector' => $connector]);
    }

    public function destroy(Connector $connector)
    {
        abort_if(
            $connector->chargers()->exists() || $connector->vehicles()->exists(),
            422,
            'This connector is used by chargers or vehicles. Set it to inactive instead.'
        );

        $connector->delete();

        return successResponse('Connector deleted.');
    }
}
