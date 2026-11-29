<?php

namespace App\Services;

use App\Models\Charger;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Vehicle;
use Carbon\Carbon;

class ReservationService
{
    public function create(User $user, array $data): Reservation
    {
        $vehicle = Vehicle::findOrFail($data['vehicle_id']);
        abort_if($vehicle->user_id !== $user->id, 403, 'This vehicle does not belong to you.');

        $charger = Charger::findOrFail($data['charger_id']);
        abort_if($charger->station_id !== (int) $data['station_id'], 422, 'This charger does not belong to the selected station.');
        abort_if(in_array($charger->status, ['maintenance', 'out_of_service']), 422, 'This charger is not available for reservations.');

        $vehicleConnectorIds = $vehicle->connectors()->pluck('connectors.id')->all();
        abort_if(! in_array($charger->connector_id, $vehicleConnectorIds), 422, 'Your vehicle does not support this charger\'s connector.');

        $startTime = Carbon::parse("{$data['date']} {$data['start_time']}");
        $endTime = $startTime->copy()->addMinutes($data['duration_minutes']);

        $this->assertNoOverlap('charger_id', $charger->id, $startTime, $endTime, 'This charger is already reserved for an overlapping time slot.');
        $this->assertNoOverlap('user_id', $user->id, $startTime, $endTime, 'You already have another reservation during this time.');

        return Reservation::create([
            'user_id' => $user->id,
            'vehicle_id' => $vehicle->id,
            'station_id' => $charger->station_id,
            'charger_id' => $charger->id,
            'start_time' => $startTime,
            'end_time' => $endTime,
            'status' => 'confirmed',
        ]);
    }

        public function cancel(User $user, Reservation $reservation): Reservation
    {
        abort_if($reservation->user_id !== $user->id, 403);

        return $this->forceCancel($reservation);
    }

    public function forceCancel(Reservation $reservation): Reservation
    {
        abort_if(! in_array($reservation->status, ['pending', 'confirmed']), 422, 'This reservation cannot be cancelled.');

        $reservation->update(['status' => 'cancelled']);

        Charger::where('id', $reservation->charger_id)
            ->where('status', 'reserved')
            ->update(['status' => 'available']);

        return $reservation;
    }

    /**
     * Manual status change by an admin (ADM-018). Only confirmed reservations move;
     * finished ones (cancelled/expired/completed) are history. A reserved charger is released.
     */
    public function changeStatus(Reservation $reservation, string $status): Reservation
    {
        if ($status === 'cancelled') {
            return $this->forceCancel($reservation);
        }

        abort_if($reservation->status !== 'confirmed', 422, 'Only confirmed reservations can change status.');
        abort_if(
            $status === 'expired' && $reservation->start_time->isFuture(),
            422,
            'A reservation can only be marked as a no-show after its start time.'
        );

        $reservation->update(['status' => $status]);

        Charger::where('id', $reservation->charger_id)
            ->where('status', 'reserved')
            ->update(['status' => 'available']);

        return $reservation;
    }

    protected function assertNoOverlap(string $column, int $id, Carbon $start, Carbon $end, string $message): void
    {
        $overlaps = Reservation::where($column, $id)
            ->whereIn('status', ['pending', 'confirmed'])
            ->where('start_time', '<', $end)
            ->where('end_time', '>', $start)
            ->exists();

        abort_if($overlaps, 422, $message);
    }
}
