<?php

namespace App\Services;

use App\Models\Charger;
use App\Models\ChargingSession;
use App\Models\Payment;
use App\Models\Reservation;
use App\Models\Station;
use App\Models\SupportTicket;
use App\Models\User;
use Carbon\CarbonPeriod;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;

class ReportService
{
    public function dashboard(): array
    {
        $from = now()->subDays(29)->startOfDay();
        $to = now()->endOfDay();

        // Staff tied to one station see only the drivers who charged there
        // (chargingSessions carries StationScope, so whereHas is scoped too).
        $drivers = fn () => User::role('ev-user')
            ->when(auth()->user()?->station_id, fn ($q) => $q->whereHas('chargingSessions'));

        return [
            'stats' => [
                'total_users' => $drivers()->count(),
                'active_users' => $drivers()->where('status', 'active')->count(),
                'total_stations' => Station::count(),
                'active_chargers' => Charger::whereNotIn('status', ['maintenance', 'out_of_service'])->count(),
                'current_sessions' => ChargingSession::where('status', 'active')->count(),
                'upcoming_reservations' => Reservation::where('status', 'confirmed')->where('start_time', '>=', now())->count(),
                'total_revenue' => round((float) $this->revenueQuery()->sum('amount'), 2),
                'total_energy_kwh' => round((float) ChargingSession::where('status', 'completed')->sum('energy_consumed_kwh'), 2),
                'open_tickets' => SupportTicket::whereIn('status', ['open', 'in_progress'])->count(),
            ],
            'charts' => [
                'sessions' => $this->daily(ChargingSession::query(), 'start_time', 'COUNT(*)', $from, $to),
                'revenue' => $this->daily($this->revenueQuery(), 'paid_at', 'SUM(amount)', $from, $to),
                'energy' => $this->daily(ChargingSession::where('status', 'completed'), 'start_time', 'SUM(energy_consumed_kwh)', $from, $to),
                'popular_stations' => $this->stationStats($from, $to)->orderByDesc('sessions_count')->limit(5)->get(),
            ],
        ];
    }

    public function report(string $type, array $filters): array
    {
        $from = isset($filters['from']) ? Carbon::parse($filters['from'])->startOfDay() : now()->subDays(29)->startOfDay();
        $to = isset($filters['to']) ? Carbon::parse($filters['to'])->endOfDay() : now()->endOfDay();
        $stationId = $filters['station_id'] ?? null;

        $data = match ($type) {
            'users' => $this->usersReport($from, $to),
            'stations' => ['stations' => $this->stationStats($from, $to)->orderBy('name')->get()],
            'popular-stations' => ['stations' => $this->stationStats($from, $to)->orderByDesc('sessions_count')->limit(10)->get()],
            'sessions' => $this->sessionsReport($from, $to, $stationId),
            'reservations' => $this->reservationsReport($from, $to, $stationId),
            'payments' => $this->paymentsReport($from, $to),
            'revenue' => $this->revenueReport($from, $to, $stationId),
            'energy' => $this->energyReport($from, $to, $stationId),
        };

        return ['from' => $from->toDateString(), 'to' => $to->toDateString(), ...$data];
    }

    protected function usersReport(Carbon $from, Carbon $to): array
    {
        return [
            'summary' => [
                'total' => User::role('ev-user')->count(),
                'new_in_period' => User::role('ev-user')->whereBetween('created_at', [$from, $to])->count(),
                'by_status' => User::role('ev-user')->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status'),
            ],
            'daily' => $this->daily(User::role('ev-user'), 'created_at', 'COUNT(*)', $from, $to),
        ];
    }

    protected function sessionsReport(Carbon $from, Carbon $to, ?int $stationId): array
    {
        $base = fn () => ChargingSession::whereBetween('start_time', [$from, $to])
            ->when($stationId, fn ($q) => $q->where('station_id', $stationId));

        return [
            'summary' => [
                'total' => $base()->count(),
                'by_status' => $base()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status'),
                'avg_duration_minutes' => round((float) $base()->where('status', 'completed')
                    ->selectRaw('AVG(TIMESTAMPDIFF(SECOND, start_time, end_time)) / 60 as value')->value('value'), 1),
                'avg_energy_kwh' => round((float) $base()->where('status', 'completed')->avg('energy_consumed_kwh'), 2),
            ],
            'daily' => $this->daily($base(), 'start_time', 'COUNT(*)', $from, $to),
        ];
    }

    protected function reservationsReport(Carbon $from, Carbon $to, ?int $stationId): array
    {
        $base = fn () => Reservation::whereBetween('start_time', [$from, $to])
            ->when($stationId, fn ($q) => $q->where('station_id', $stationId));

        $byStatus = $base()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');
        $finished = ($byStatus['completed'] ?? 0) + ($byStatus['expired'] ?? 0);

        return [
            'summary' => [
                'total' => $byStatus->sum(),
                'by_status' => $byStatus,
                'no_show_rate_percent' => $finished > 0 ? round(($byStatus['expired'] ?? 0) / $finished * 100, 1) : 0,
            ],
            'daily' => $this->daily($base(), 'start_time', 'COUNT(*)', $from, $to),
        ];
    }

    protected function paymentsReport(Carbon $from, Carbon $to): array
    {
        return [
            'breakdown' => Payment::whereBetween('created_at', [$from, $to])
                ->selectRaw('type, method, status, COUNT(*) as count, SUM(amount) as total')
                ->groupBy('type', 'method', 'status')
                ->orderBy('type')
                ->get(),
            'wallet_deposits_total' => round((float) Payment::where('type', 'wallet_deposit')->where('status', 'paid')
                ->whereBetween('paid_at', [$from, $to])->sum('amount'), 2),
        ];
    }

    protected function revenueReport(Carbon $from, Carbon $to, ?int $stationId): array
    {
        $base = fn () => $this->revenueQuery()
            ->whereBetween('paid_at', [$from, $to])
            ->when($stationId, fn ($q) => $q->whereHas('chargingSession', fn ($s) => $s->where('station_id', $stationId)));

        return [
            'summary' => [
                'total' => round((float) $base()->sum('amount'), 2),
                'by_method' => $base()->selectRaw('method, SUM(amount) as total')->groupBy('method')->pluck('total', 'method'),
            ],
            'daily' => $this->daily($base(), 'paid_at', 'SUM(amount)', $from, $to),
        ];
    }

    protected function energyReport(Carbon $from, Carbon $to, ?int $stationId): array
    {
        $base = fn () => ChargingSession::where('charging_sessions.status', 'completed')
            ->whereBetween('charging_sessions.start_time', [$from, $to])
            ->when($stationId, fn ($q) => $q->where('charging_sessions.station_id', $stationId));

        return [
            'summary' => [
                'total_kwh' => round((float) $base()->sum('energy_consumed_kwh'), 2),
                'by_current' => $base()
                    ->join('chargers', 'chargers.id', '=', 'charging_sessions.charger_id')
                    ->join('charging_types', 'charging_types.id', '=', 'chargers.charging_type_id')
                    ->selectRaw('charging_types.current, SUM(charging_sessions.energy_consumed_kwh) as total')
                    ->groupBy('charging_types.current')
                    ->pluck('total', 'current'),
            ],
            'daily' => $this->daily($base(), 'charging_sessions.start_time', 'SUM(charging_sessions.energy_consumed_kwh)', $from, $to),
        ];
    }

    protected function stationStats(Carbon $from, Carbon $to): Builder
    {
        return Station::query()
            ->withCount([
                'chargers',
                'chargingSessions as sessions_count' => fn ($q) => $q->whereBetween('start_time', [$from, $to]),
            ])
            ->withSum(['chargingSessions as energy_kwh' => fn ($q) => $q->whereBetween('start_time', [$from, $to])], 'energy_consumed_kwh')
            ->withSum(['payments as revenue' => fn ($q) => $q->where('payments.type', 'charging')
                ->where('payments.status', 'paid')
                ->whereBetween('payments.paid_at', [$from, $to])], 'amount')
            ->withAvg('reviews', 'rating');
    }

    protected function revenueQuery(): Builder
    {
        return Payment::where('type', 'charging')->where('status', 'paid');
    }

    protected function daily(Builder $query, string $column, string $aggregate, Carbon $from, Carbon $to): array
    {
        $rows = $query->whereBetween($column, [$from, $to])
            ->selectRaw("DATE({$column}) as day, {$aggregate} as value")
            ->groupBy('day')
            ->pluck('value', 'day');

        return collect(CarbonPeriod::create($from->copy()->startOfDay(), '1 day', $to->copy()->startOfDay()))
            ->map(fn ($date) => [
                'date' => $date->toDateString(),
                'value' => round((float) ($rows[$date->toDateString()] ?? 0), 2),
            ])
            ->all();
    }
}
