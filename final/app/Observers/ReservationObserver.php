<?php

namespace App\Observers;

use App\Models\Reservation;
use App\Services\NotificationService;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class ReservationObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(protected NotificationService $notificationService) {}

    public function created(Reservation $reservation): void
    {
        if ($reservation->status !== 'confirmed') {
            return;
        }

        $this->notificationService->send(
            $reservation->user,
            'reservation_confirmed',
            'Reservation confirmed',
            "Your reservation at {$reservation->station->name} on {$reservation->start_time->format('M d, H:i')} is confirmed.",
            ['reservation_id' => $reservation->id]
        );
    }

    public function updated(Reservation $reservation): void
    {
        if (! $reservation->wasChanged('status') || $reservation->status !== 'cancelled') {
            return;
        }

        $this->notificationService->send(
            $reservation->user,
            'reservation_cancelled',
            'Reservation cancelled',
            "Your reservation at {$reservation->station->name} on {$reservation->start_time->format('M d, H:i')} has been cancelled.",
            ['reservation_id' => $reservation->id]
        );
    }
}
