<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\PaySessionRequest;
use App\Models\ChargingSession;
use App\Models\Payment;
use App\Services\PaymentService;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    public function __construct(protected PaymentService $paymentService) {}

    public function index(Request $request)
    {
        $request->validate(['status' => ['nullable', 'in:pending,paid,failed,refunded']]);

        $payments = $request->user()->payments()->with('chargingSession')
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        return successResponse('Payments.', ['payments' => $payments]);
    }

        public function store(PaySessionRequest $request)
    {
        $session = ChargingSession::findOrFail($request->validated('charging_session_id'));

        if ($request->validated('method') === 'stripe') {
            $result = $this->paymentService->payWithStripe($request->user(), $session);

            return successResponse('Payment intent created. Confirm it with the client secret.', $result, 201);
        }

        $payment = $this->paymentService->payForSession($request->user(), $session, $request->validated('method'));

        return successResponse('Payment recorded.', ['payment' => $payment], 201);
    }


    public function show(Request $request, Payment $payment)
    {
        abort_if($payment->user_id !== $request->user()->id, 403);

        return successResponse('Payment.', ['payment' => $payment->load('chargingSession')]);
    }
}
