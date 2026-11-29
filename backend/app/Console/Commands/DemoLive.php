<?php

namespace App\Console\Commands;

use App\Models\Charger;
use App\Models\ChargingSession;
use App\Models\Reservation;
use App\Models\User;
use App\Services\ChargingSessionService;
use App\Services\ReservationService;
use Illuminate\Console\Command;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Local demo helper: puts the network "in motion" so the dashboard has live data —
 * starts real charging sessions on free chargers and books upcoming reservations.
 * Everything goes through the same services the driver app uses, so every business
 * rule (connector compatibility, actual power, reservation conflicts) still applies.
 * With `php artisan schedule:work` running, the simulator then advances the sessions.
 */
class DemoLive extends Command
{
    protected $signature = 'demo:live
        {--sessions=3 : How many charging sessions to start}
        {--reservations=2 : How many upcoming reservations to book (tomorrow)}';

    protected $description = 'Start demo charging sessions and reservations so the dashboard shows live activity (local only)';

    public function handle(ChargingSessionService $sessions, ReservationService $reservations): int
    {
        if (! app()->isLocal()) {
            $this->error('demo:live only runs when APP_ENV=local.');

            return self::FAILURE;
        }

        $busyDrivers = ChargingSession::where('status', 'active')->pluck('user_id')->all();
        $drivers = User::role('ev-user')
            ->where('status', 'active')
            ->whereNotIn('id', $busyDrivers)
            ->with('vehicles.connectors')
            ->get()
            ->shuffle();

        // Fast DC chargers first: their SOC visibly climbs on every 10-second tick.
        $chargers = Charger::with('chargingType')
            ->where('status', 'available')
            ->get()
            ->sortByDesc(fn ($c) => ($c->chargingType->current === 'DC' ? 1000 : 0) + (float) $c->power_kw)
            ->values();

        $started = [];
        foreach ($chargers as $charger) {
            if (count($started) >= (int) $this->option('sessions')) {
                break;
            }

            foreach ($drivers as $i => $driver) {
                $vehicle = $driver->vehicles->first(fn ($v) => $v->connectors->contains('id', $charger->connector_id));
                if (! $vehicle) {
                    continue;
                }

                $startSoc = random_int(15, 40);
                try {
                    $session = $sessions->start($driver, [
                        'vehicle_id' => $vehicle->id,
                        'charger_id' => $charger->id,
                        'start_soc' => $startSoc,
                        'target_soc' => collect([80, 85, 90])->random(),
                    ]);
                } catch (HttpException $e) {
                    continue; // e.g. conflicts with an upcoming reservation — try the next driver
                }

                $started[] = [
                    $session->id,
                    $driver->full_name,
                    "{$vehicle->manufacturer} {$vehicle->model}",
                    $charger->code,
                    "{$session->charging_power_kw} kW",
                    "{$startSoc}% → ".(int) $session->target_soc."%",
                ];
                $drivers->forget($i);
                break;
            }
        }

        $booked = [];
        $slot = now()->addDay()->setTime(9, 0);
        $freeChargers = Charger::whereIn('status', ['available', 'busy'])->get()->shuffle();
        foreach ($freeChargers as $charger) {
            if (count($booked) >= (int) $this->option('reservations')) {
                break;
            }

            foreach ($drivers as $i => $driver) {
                $vehicle = $driver->vehicles->first(fn ($v) => $v->connectors->contains('id', $charger->connector_id));
                if (! $vehicle) {
                    continue;
                }

                try {
                    $reservation = $reservations->create($driver, [
                        'vehicle_id' => $vehicle->id,
                        'station_id' => $charger->station_id,
                        'charger_id' => $charger->id,
                        'date' => $slot->toDateString(),
                        'start_time' => $slot->format('H:i'),
                        'duration_minutes' => 60,
                    ]);
                } catch (HttpException $e) {
                    continue;
                }

                $booked[] = [$reservation->id, $driver->full_name, $charger->code, $reservation->start_time->format('D d M H:i')];
                $drivers->forget($i);
                $slot->addHours(2);
                break;
            }
        }

        $this->components->info(count($started).' charging session(s) started');
        if ($started) {
            $this->table(['Session', 'Driver', 'Vehicle', 'Charger', 'Power', 'SOC'], $started);
        }
        $this->components->info(count($booked).' reservation(s) booked');
        if ($booked) {
            $this->table(['Reservation', 'Driver', 'Charger', 'Starts'], $booked);
        }
        if (! $started && ! $chargers->count()) {
            $this->components->warn('No charger is available — confirm departures on the Chargers page first.');
        }
        $this->line('  Keep <info>php artisan schedule:work</info> running so the simulator advances the sessions.');

        return self::SUCCESS;
    }
}
