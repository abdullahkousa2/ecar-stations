<?php

namespace App\Observers;

use App\Models\ChargingSession;
use App\Services\NotificationService;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class ChargingSessionObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(protected NotificationService $notificationService) {}

    public function created(ChargingSession $session): void
    {
        $this->notificationService->send(
            $session->user,
            'charging_started',
            'Charging started',
            "Charging started on {$session->charger->code} at {$session->charging_power_kw} kW. Target: {$session->target_soc}%.",
            ['charging_session_id' => $session->id]
        );
    }

    public function updated(ChargingSession $session): void
    {
        if (! $session->wasChanged('status') || $session->status !== 'completed') {
            return;
        }

        $this->notificationService->send(
            $session->user,
            'charging_completed',
            'Charging completed',
            "Charging completed: {$session->energy_consumed_kwh} kWh delivered. Total cost: {$session->total_cost} USD.",
            ['charging_session_id' => $session->id]
        );
    }
}
