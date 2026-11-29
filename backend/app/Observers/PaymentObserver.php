<?php

namespace App\Observers;

use App\Models\Payment;
use App\Services\NotificationService;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class PaymentObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(protected NotificationService $notificationService) {}

    public function created(Payment $payment): void
    {
        if ($payment->status === 'paid' && (float) $payment->amount > 0) {
            $this->notifyPaid($payment);
        }
    }

    public function updated(Payment $payment): void
    {
        if (! $payment->wasChanged('status')) {
            return;
        }

        if ($payment->status === 'paid') {
            $this->notifyPaid($payment);
        }

        if ($payment->status === 'refunded') {
            $destination = $payment->method === 'stripe' ? 'your card' : 'your wallet';

            $this->notificationService->send(
                $payment->user,
                'payment_refunded',
                'Payment refunded',
                "{$payment->amount} USD for charging session #{$payment->charging_session_id} was refunded to {$destination}.",
                ['payment_id' => $payment->id]
            );
        }

        if ($payment->status === 'failed') {
            $this->notificationService->send(
                $payment->user,
                'payment_failed',
                'Payment failed',
                "Your payment of {$payment->amount} USD could not be completed. Please try again.",
                ['payment_id' => $payment->id]
            );
        }
    }

    protected function notifyPaid(Payment $payment): void
    {
        $body = $payment->type === 'wallet_deposit'
            ? "{$payment->amount} USD has been added to your wallet."
            : "Payment of {$payment->amount} USD received for charging session #{$payment->charging_session_id}.";

        $this->notificationService->send(
            $payment->user,
            'payment_successful',
            'Payment successful',
            $body,
            ['payment_id' => $payment->id]
        );
    }
}
