<?php

namespace App\Console\Commands;

use App\Models\ChargingSession;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Console\Command;

class FlagOverstayingVehicles extends Command
{
    protected $signature = 'chargers:flag-overstays';

    protected $description = 'Notify drivers and station staff when a vehicle stays past the 15-minute grace period';

    public function handle(NotificationService $notificationService): int
    {
        $overstays = ChargingSession::with(['user', 'charger.station'])
            ->where('status', 'completed')
            ->whereNull('departed_at')
            ->whereNull('overstay_notified_at')
            ->where('end_time', '<=', now()->subMinutes(15))
            ->whereHas('charger', fn ($q) => $q->where('status', 'charging_completed'))
            ->get();


        foreach ($overstays as $session) {
            $notificationService->send(
                $session->user,
                'grace_period_ended',
                'Please move your vehicle',
                "Your charging at {$session->charger->code} finished 15 minutes ago. Please free the charger for the next driver.",
                ['charging_session_id' => $session->id]
            );
            $staff = User::permission('chargers.update')
                ->where('status', 'active')
                ->where(fn ($q) => $q->whereNull('station_id')->orWhere('station_id', $session->station_id))
                ->get();

            foreach ($staff as $member) {
                $notificationService->send(
                    $member,
                    'vehicle_overstay',
                    'Vehicle overstaying',
                    "A vehicle is still at {$session->charger->code} ({$session->charger->station->name}) 15 minutes after charging finished. Please confirm its departure.",
                    ['charger_id' => $session->charger_id, 'charging_session_id' => $session->id]
                );
            }

            $session->update(['overstay_notified_at' => now()]);
        }

        $this->info("Flagged {$overstays->count()} overstaying vehicle(s).");

        return self::SUCCESS;
    }
}
