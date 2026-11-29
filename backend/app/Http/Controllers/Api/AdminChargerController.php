<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreChargerRequest;
use App\Http\Requests\Admin\UpdateChargerRequest;
use App\Models\Charger;
use App\Models\ChargingSession;
use App\Models\ChargingType;
use App\Models\Reservation;
use Illuminate\Http\Request;
use App\Http\Requests\Admin\ReportChargerIssueRequest;
use App\Models\SupportTicket;


class AdminChargerController extends Controller
{
    public function chargingTypes()
    {
        $types = ChargingType::orderBy('current')->orderBy('power_kw')->get();

        return successResponse('Charging types.', ['charging_types' => $types]);
    }

    public function index(Request $request)
    {
        $chargers = Charger::with(['station:id,name', 'chargingType', 'connector'])
            ->when($request->station_id, fn ($q, $stationId) => $q->where('station_id', $stationId))
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->orderBy('station_id')
            ->orderBy('power_kw')
            ->paginate(15)
            ->withQueryString();

        return successResponse('Chargers.', ['chargers' => $chargers]);
    }

    public function store(StoreChargerRequest $request)
    {
        $charger = Charger::create($request->validated());

        return successResponse('Charger created.', ['charger' => $charger->fresh(['station:id,name', 'chargingType', 'connector'])], 201);
    }

    public function show(Charger $charger)
    {
        return successResponse('Charger.', ['charger' => $charger->load(['station:id,name', 'chargingType', 'connector'])]);
    }

    public function update(UpdateChargerRequest $request, Charger $charger)
    {
        abort_if(
            in_array($charger->status, ['busy', 'reserved', 'charging_completed']),
            422,
            'This charger is currently in use. Wait until it becomes available before editing it.'
        );

        $charger->update($request->validated());

        return successResponse('Charger updated.', ['charger' => $charger->load(['station:id,name', 'chargingType', 'connector'])]);
    }

    public function destroy(Charger $charger)
    {
        $hasHistory = ChargingSession::where('charger_id', $charger->id)->exists()
            || Reservation::where('charger_id', $charger->id)->exists();

        abort_if($hasHistory, 422, 'This charger has charging or reservation history. Set its status to out_of_service instead.');

        $charger->delete();

        return successResponse('Charger deleted.');
    }
        public function reportIssue(ReportChargerIssueRequest $request, Charger $charger)
    {
        $ticket = SupportTicket::create([
            'user_id' => $request->user()->id,
            'category' => 'charger',
            'subject' => "Charger {$charger->code} reported by station staff",
            'description' => $request->description,
            'station_id' => $charger->station_id,
            'status' => 'open',
        ]);

        if ($request->boolean('set_maintenance') && $charger->status === 'available') {
            $charger->update(['status' => 'maintenance']);
        }

        return successResponse('Issue reported.', ['ticket' => $ticket, 'charger' => $charger], 201);
    }

}
