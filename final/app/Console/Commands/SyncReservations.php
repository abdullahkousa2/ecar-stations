<?php

namespace App\Console\Commands;


use App\Models\Charger;
use App\Models\Reservation;
use Illuminate\Console\Command;
use App\Services\NotificationService;


class SyncReservations extends Command
{
    protected $signature = 'reservations:sync';

    protected $description = 'Expire no-show reservations and hold chargers for reservations that have started';

        public function handle(NotificationService $notificationService): int
    {
        $noShows = Reservation::where('status', 'confirmed')
            ->where('start_time', '<=', now()->subMinutes(15))
            ->get();

        foreach ($noShows as $reservation) {
            $reservation->update(['status' => 'expired']);

            Charger::where('id', $reservation->charger_id)
                ->where('status', 'reserved')
                ->update(['status' => 'available']);
        }

        $held = Charger::where('status', 'available')
            ->whereHas('reservations', fn ($q) => $q->where('status', 'confirmed')
            ->where('start_time', '<=', now())
            ->where('end_time', '>', now()))
            ->update(['status' => 'reserved']);

                    $upcoming = Reservation::with('station')
            ->where('status', 'confirmed')
            ->whereNull('reminded_at')
            ->whereBetween('start_time', [now(), now()->addMinutes(30)])
            ->get();

        foreach ($upcoming as $reservation) {
            $notificationService->send(
                $reservation->user,
                'reservation_reminder',
                'Reservation reminder',
                "Your reservation at {$reservation->station->name} starts at {$reservation->start_time->format('H:i')}.",
                ['reservation_id' => $reservation->id]
            );

            $reservation->update(['reminded_at' => now()]);
        }


        $this->info("Expired {$noShows->count()} reservation(s), held {$held} charger(s).");

        return self::SUCCESS;
    }
}
