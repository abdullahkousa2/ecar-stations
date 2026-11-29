<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Reservation;
use App\Services\ReservationService;
use Illuminate\Http\Request;

class AdminReservationController extends Controller
{
    protected array $relations = ['user:id,full_name,phone', 'vehicle:id,manufacturer,model', 'station:id,name', 'charger:id,code'];

    public function __construct(protected ReservationService $reservationService) {}

    public function index(Request $request)
    {
        $reservations = Reservation::with($this->relations)
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->when($request->station_id, fn ($q, $stationId) => $q->where('station_id', $stationId))
            ->when($request->date, fn ($q, $date) => $q->whereDate('start_time', $date))
            ->latest('start_time')
            ->paginate(15)
            ->withQueryString();

        return successResponse('Reservations.', ['reservations' => $reservations]);
    }

    public function show(Reservation $reservation)
    {
        return successResponse('Reservation.', ['reservation' => $reservation->load([...$this->relations, 'chargingSession'])]);
    }

    public function cancel(Reservation $reservation)
    {
        $reservation = $this->reservationService->forceCancel($reservation);

        return successResponse('Reservation cancelled.', ['reservation' => $reservation]);
    }

    public function updateStatus(Request $request, Reservation $reservation)
    {
        $request->validate(['status' => ['required', 'in:cancelled,expired,completed']]);

        $reservation = $this->reservationService->changeStatus($reservation, $request->status);

        return successResponse('Reservation status updated.', ['reservation' => $reservation->load($this->relations)]);
    }
}
