<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreReservationRequest;
use App\Models\Reservation;
use App\Services\ReservationService;
use Illuminate\Http\Request;

class ReservationController extends Controller
{
    public function __construct(protected ReservationService $reservationService) {}

    public function index(Request $request)
    {
        $request->validate(['status' => ['nullable', 'in:confirmed,cancelled,expired,completed']]);

        $reservations = $request->user()->reservations()->with(['vehicle', 'station', 'charger'])
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->latest('start_time')
            ->paginate(15)
            ->withQueryString();

        return successResponse('Reservations.', ['reservations' => $reservations]);
    }

    public function store(StoreReservationRequest $request)
    {
        $reservation = $this->reservationService->create($request->user(), $request->validated());

        return successResponse('Reservation created.', ['reservation' => $reservation->load(['vehicle', 'station', 'charger'])], 201);
    }

    public function show(Request $request, Reservation $reservation)
    {
        abort_if($reservation->user_id !== $request->user()->id, 403);

        return successResponse('Reservation.', ['reservation' => $reservation->load(['vehicle', 'station', 'charger'])]);
    }

    public function destroy(Request $request, Reservation $reservation)
    {
        $this->reservationService->cancel($request->user(), $reservation);

        return successResponse('Reservation cancelled.');
    }
}
