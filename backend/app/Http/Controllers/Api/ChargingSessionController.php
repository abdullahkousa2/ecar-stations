<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StartChargingSessionRequest;
use App\Models\ChargingSession;
use App\Services\ChargingSessionService;
use Illuminate\Http\Request;

class ChargingSessionController extends Controller
{
    public function __construct(protected ChargingSessionService $chargingSessionService) {}

    /**
     * Charging history (FR-091..093): station, charger, date, duration, energy, cost
     * and payment status — filterable by date range and status.
     */
    public function index(Request $request)
    {
        $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
            'status' => ['nullable', 'in:active,completed'],
        ]);

        $sessions = $request->user()->chargingSessions()
            ->with(['vehicle:id,manufacturer,model', 'station:id,name,city', 'charger:id,code,power_kw', 'payments:id,charging_session_id,status,method,amount'])
            ->when($request->from, fn ($q, $from) => $q->whereDate('start_time', '>=', $from))
            ->when($request->to, fn ($q, $to) => $q->whereDate('start_time', '<=', $to))
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->latest('start_time')
            ->paginate(15)
            ->withQueryString();

        $sessions->getCollection()->each->append('payment_status');

        return successResponse('Charging sessions.', ['charging_sessions' => $sessions]);
    }

    public function active(Request $request)
    {
        $session = $request->user()->chargingSessions()->where('status', 'active')->latest('start_time')->first();

        if (! $session) {
            return successResponse('No active charging session.', ['charging_session' => null]);
        }

        $session = $this->chargingSessionService->evaluate($session);

        return successResponse('Active charging session.', ['charging_session' => $session->load(['vehicle', 'station', 'charger'])]);
    }

    public function store(StartChargingSessionRequest $request)
    {
        $session = $this->chargingSessionService->start($request->user(), $request->validated());

        return successResponse('Charging session started.', ['charging_session' => $session->load(['vehicle', 'station', 'charger'])], 201);
    }

    public function show(Request $request, ChargingSession $chargingSession)
    {
        abort_if($chargingSession->user_id !== $request->user()->id, 403);

        $chargingSession = $this->chargingSessionService->evaluate($chargingSession);

        return successResponse('Charging session.', ['charging_session' => $chargingSession->load(['vehicle', 'station', 'charger', 'payments:id,charging_session_id,status,method,amount'])->append('summary')]);

    }

    public function stop(Request $request, ChargingSession $chargingSession)
    {
        $chargingSession = $this->chargingSessionService->stop($request->user(), $chargingSession);

        return successResponse('Charging session stopped.', ['charging_session' => $chargingSession->load(['vehicle', 'station', 'charger'])->append('summary')]);

    }
}
