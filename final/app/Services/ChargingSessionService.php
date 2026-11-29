<?php

namespace App\Services;

use App\Models\Charger;
use App\Models\ChargingSession;
use App\Models\Payment;
use App\Models\Pricing;
use App\Models\Reservation;
use App\Models\User;
use App\Models\Vehicle;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;


class ChargingSessionService
{
        public function start(User $user, array $data): ChargingSession
    {
        $vehicle = Vehicle::findOrFail($data['vehicle_id']);
        abort_if($vehicle->user_id !== $user->id, 403, 'This vehicle does not belong to you.');
        abort_if(
            ChargingSession::where('vehicle_id', $vehicle->id)->where('status', 'active')->exists(),
            422,
            'This vehicle already has an active charging session.'
        );

        return DB::transaction(function () use ($user, $data, $vehicle) {
            $charger = Charger::with('chargingType')->lockForUpdate()->findOrFail($data['charger_id']);
            $reservation = $this->resolveReservation($user, $data, $charger, $vehicle);

            $allowedStatuses = $reservation ? ['available', 'reserved'] : ['available'];
            abort_if(! in_array($charger->status, $allowedStatuses), 422, 'This charger is not available for charging.');

            $vehicleConnectorIds = $vehicle->connectors()->pluck('connectors.id')->all();
            abort_if(! in_array($charger->connector_id, $vehicleConnectorIds), 422, 'Your vehicle does not support this charger\'s connector.');

            $chargerPower = (float) $charger->power_kw;
            $vehicleMaxPower = $charger->chargingType->current === 'AC'
                ? (float) $vehicle->ac_max_power_kw
                : (float) $vehicle->dc_max_power_kw;
            $actualPower = min($chargerPower, $vehicleMaxPower);
            abort_if($actualPower <= 0, 422, 'Your vehicle cannot charge on this charger type.');

            $requiredEnergyKwh = $vehicle->battery_capacity_kwh * ($data['target_soc'] - $data['start_soc']) / 100;
            $estimatedEnd = now()->addSeconds((int) ceil($requiredEnergyKwh / $actualPower * 3600));
            $this->assertNoReservationConflict($charger, $estimatedEnd, $reservation);

            $price = Pricing::where('current', $charger->chargingType->current)->firstOrFail();

            $session = ChargingSession::create([
                'user_id' => $user->id,
                'vehicle_id' => $vehicle->id,
                'station_id' => $charger->station_id,
                'charger_id' => $charger->id,
                'reservation_id' => $reservation?->id,
                'start_time' => now(),
                'start_soc' => $data['start_soc'],
                'target_soc' => $data['target_soc'],
                'current_soc' => $data['start_soc'],
                'charging_power_kw' => $actualPower,
                'price_per_kwh' => $price->price_per_kwh,
                'status' => 'active',
            ]);

            $charger->update(['status' => 'busy']);
            $reservation?->update(['status' => 'completed']);

            return $session;
        });
    }

        public function evaluate(ChargingSession $session): ChargingSession
    {
        if ($session->status !== 'active') {
            return $session;
        }

        $vehicle = $session->vehicle;

        $requiredEnergyKwh = $vehicle->battery_capacity_kwh
            * ($session->target_soc - $session->start_soc) / 100;

        $elapsedHours = $session->start_time->diffInSeconds(now()) / 3600;
        $energyFromElapsedTime = $session->charging_power_kw * $elapsedHours;

        $energyConsumed = min($energyFromElapsedTime, $requiredEnergyKwh);

        $session->energy_consumed_kwh = $energyConsumed;
        $session->total_cost = $energyConsumed * $session->price_per_kwh;
        $session->current_soc = min(
            $session->start_soc + $energyConsumed / $vehicle->battery_capacity_kwh * 100,
            $session->target_soc
        );


        if ($energyConsumed >= $requiredEnergyKwh) {
            $this->complete($session, $session->start_time->copy()->addSeconds((int) round($requiredEnergyKwh / $session->charging_power_kw * 3600)));

            return $session;
        }

        $session->save();

        return $session;
    }

            public function stop(User $user, ChargingSession $session): ChargingSession
    {
        abort_if($session->user_id !== $user->id, 403, 'This charging session does not belong to you.');

        return $this->forceStop($session);
    }

    public function forceStop(ChargingSession $session): ChargingSession
    {
        abort_if($session->status !== 'active', 422, 'Only active sessions can be stopped.');

        $session = $this->evaluate($session);

        if ($session->status === 'active') {
            $this->complete($session, now());
        }

        return $session;
    }

    /**
     * Ends a session: the charger waits for staff to confirm departure, and the session
     * gets its payment record (FR-082) — pending until the driver pays. A zero-cost
     * session (stopped instantly) is recorded as paid so it never shows as a debt.
     */
    protected function complete(ChargingSession $session, Carbon $endTime): void
    {
        DB::transaction(function () use ($session, $endTime) {
            $session->status = 'completed';
            $session->end_time = $endTime;
            $session->save();

            $session->charger->update(['status' => 'charging_completed']);

            $free = (float) $session->total_cost <= 0;

            Payment::firstOrCreate(
                ['charging_session_id' => $session->id, 'type' => 'charging'],
                [
                    'user_id' => $session->user_id,
                    'amount' => $session->total_cost,
                    'status' => $free ? 'paid' : 'pending',
                    'paid_at' => $free ? now() : null,
                ]
            );
        });
    }

        public function confirmDeparture(Charger $charger): Charger
    {
        abort_if($charger->status !== 'charging_completed', 422, 'Only chargers waiting for vehicle departure can be released.');

        ChargingSession::where('charger_id', $charger->id)
            ->where('status', 'completed')
            ->whereNull('departed_at')
            ->latest('end_time')
            ->first()
            ?->update(['departed_at' => now()]);

        $charger->update(['status' => 'available']);

        return $charger;
    }


        protected function resolveReservation(User $user, array $data, Charger $charger, Vehicle $vehicle): ?Reservation
    {
        if (empty($data['reservation_id'])) {
            return null;
        }

        $reservation = Reservation::findOrFail($data['reservation_id']);
        abort_if($reservation->user_id !== $user->id, 403, 'This reservation does not belong to you.');
        abort_if($reservation->status !== 'confirmed', 422, 'This reservation is no longer active.');
        abort_if(
            $reservation->charger_id !== $charger->id || $reservation->vehicle_id !== $vehicle->id,
            422,
            'This reservation is for a different charger or vehicle.'
        );
        abort_if(
            now()->lt($reservation->start_time) || now()->gte($reservation->end_time),
            422,
            'You can only start charging during your reservation time.'
        );

        return $reservation;
    }

    protected function assertNoReservationConflict(Charger $charger, Carbon $estimatedEnd, ?Reservation $own): void
    {
        $conflict = Reservation::where('charger_id', $charger->id)
            ->where('status', 'confirmed')
            ->when($own, fn ($q) => $q->where('id', '!=', $own->id))
            ->where('start_time', '<', $estimatedEnd)
            ->where('end_time', '>', now())
            ->exists();

        abort_if($conflict, 409, 'This charger is reserved before your charging would finish. Choose a lower target SOC or another charger.');
    }
}
