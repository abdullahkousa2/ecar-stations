<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Charger;
use App\Models\ChargingSession;
use App\Services\ChargingSessionService;
use Illuminate\Http\Request;

class AdminChargingSessionController extends Controller
{
    protected array $relations = ['user:id,full_name,phone', 'vehicle:id,manufacturer,model,battery_capacity_kwh', 'station:id,name', 'charger:id,code'];

    public function __construct(protected ChargingSessionService $chargingSessionService) {}

    public function index(Request $request)
    {
        $sessions = ChargingSession::with([...$this->relations, 'payments:id,charging_session_id,status,method,amount'])
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->when($request->station_id, fn ($q, $stationId) => $q->where('station_id', $stationId))
            ->when($request->user_id, fn ($q, $userId) => $q->where('user_id', $userId))
            ->when($request->from, fn ($q, $from) => $q->whereDate('start_time', '>=', $from))
            ->when($request->to, fn ($q, $to) => $q->whereDate('start_time', '<=', $to))
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        $sessions->getCollection()->each->append('payment_status');

        return successResponse('Charging sessions.', ['charging_sessions' => $sessions]);
    }

    public function show(ChargingSession $session)
    {
        $session = $this->chargingSessionService->evaluate($session);

        return successResponse('Charging session.', ['charging_session' => $session->load([...$this->relations, 'payments'])->append('summary')]);

    }

    public function stop(ChargingSession $session)
    {
        $session = $this->chargingSessionService->forceStop($session);

        return successResponse('Charging session stopped.', ['charging_session' => $session]);
    }

    public function confirmDeparture(Charger $charger)
    {
        $charger = $this->chargingSessionService->confirmDeparture($charger);

        return successResponse('Vehicle departure confirmed. Charger is available.', ['charger' => $charger]);
    }
}
