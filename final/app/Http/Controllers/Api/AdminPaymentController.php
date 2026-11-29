<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Services\PaymentService;
use Illuminate\Http\Request;

class AdminPaymentController extends Controller
{
    public function __construct(protected PaymentService $paymentService) {}

    public function index(Request $request)
    {
        $request->validate([
            'status' => ['nullable', 'in:pending,paid,failed,refunded'],
            'method' => ['nullable', 'in:wallet,cash,stripe'],
            'type' => ['nullable', 'in:charging,wallet_deposit'],
            'user_id' => ['nullable', 'integer'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $payments = Payment::with('user:id,full_name,phone')
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->when($request->method, fn ($q, $method) => $q->where('method', $method))
            ->when($request->type, fn ($q, $type) => $q->where('type', $type))
            ->when($request->user_id, fn ($q, $userId) => $q->where('user_id', $userId))
            ->when($request->from, fn ($q, $from) => $q->whereDate('created_at', '>=', $from))
            ->when($request->to, fn ($q, $to) => $q->whereDate('created_at', '<=', $to))
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        return successResponse('Payments.', ['payments' => $payments]);
    }

    public function show(Payment $payment)
    {
        return successResponse('Payment.', ['payment' => $payment->load(['user:id,full_name,phone', 'chargingSession'])]);
    }

    public function confirmCash(Payment $payment)
    {
        $payment = $this->paymentService->confirmCash($payment);

        return successResponse('Cash payment confirmed.', ['payment' => $payment]);
    }

    public function refund(Request $request, Payment $payment)
    {
        $request->validate(['reason' => ['required', 'string', 'max:255']]);

        $payment = $this->paymentService->refund($payment, $request->reason, $request->user());

        return successResponse('Payment refunded.', ['payment' => $payment]);
    }
}
