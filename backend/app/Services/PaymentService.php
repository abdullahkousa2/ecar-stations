<?php

namespace App\Services;

use App\Models\ChargingSession;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class PaymentService
{
        public function __construct(
        protected WalletService $walletService,
        protected StripePaymentService $stripePaymentService
    ) {}


    public function payForSession(User $user, ChargingSession $session, string $method): Payment
    {
                $this->assertPayable($user, $session);

        if ($method === 'wallet') {
            return DB::transaction(function () use ($user, $session) {
                $transaction = $this->walletService->debit(
                    $user,
                    (float) $session->total_cost,
                    'charging_payment',
                    "SESSION-{$session->id}"
                );

                $payment = $this->openPayment($session);
                $payment->update([
                    'method' => 'wallet',
                    'status' => 'paid',
                    'transaction_reference' => "WTX-{$transaction->id}",
                    'paid_at' => now(),
                ]);

                return $payment;
            });
        }

        // Cash: the record stays pending until station staff confirm they received the money.
        $payment = $this->openPayment($session);
        $payment->update(['method' => 'cash']);

        return $payment;
    }

        public function confirmCash(Payment $payment): Payment
    {
        // Staff can also collect cash for a session whose driver never picked a method.
        abort_if(
            $payment->type !== 'charging' || $payment->status !== 'pending' || ! in_array($payment->method, ['cash', null], true),
            422,
            'Only pending cash payments can be confirmed.'
        );

        $payment->update([
            'method' => 'cash',
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        return $payment;
    }

    public function payWithStripe(User $user, ChargingSession $session): array
    {
        $this->assertPayable($user, $session);

        return $this->stripePaymentService->createIntent($user, (float) $session->total_cost, 'charging', $session, $this->openPayment($session));
    }

    /**
     * Full refund of a paid charging payment (FR-083 "Refunded"): card payments go back
     * to the card through Stripe, wallet and cash payments are credited to the wallet.
     */
    public function refund(Payment $payment, string $reason, User $admin): Payment
    {
        abort_if($payment->type !== 'charging', 422, 'Only charging payments can be refunded — use a wallet adjustment for deposits.');
        abort_if($payment->status !== 'paid', 422, 'Only paid payments can be refunded.');
        abort_if((float) $payment->amount <= 0, 422, 'This payment has nothing to refund.');

        if ($payment->method === 'stripe') {
            $refundReference = $this->stripePaymentService->refund($payment);

            $payment->update([
                'status' => 'refunded',
                'refunded_at' => now(),
                'refund_reason' => $reason,
                'refund_reference' => $refundReference,
            ]);

            return $payment;
        }

        return DB::transaction(function () use ($payment, $reason, $admin) {
            $locked = Payment::whereKey($payment->id)->lockForUpdate()->first();
            abort_if($locked->status !== 'paid', 422, 'Only paid payments can be refunded.');

            $transaction = $this->walletService->credit(
                $payment->user,
                (float) $payment->amount,
                'refund',
                "PAYMENT-{$payment->id}",
                $reason,
                $admin
            );

            $locked->update([
                'status' => 'refunded',
                'refunded_at' => now(),
                'refund_reason' => $reason,
                'refund_reference' => "WTX-{$transaction->id}",
            ]);

            return $locked;
        });
    }

    /**
     * The session's pending payment record, created on completion (FR-082). A new one is
     * opened only if the last attempt failed or the session predates these records.
     */
    protected function openPayment(ChargingSession $session): Payment
    {
        return $session->payments()->where('type', 'charging')->where('status', 'pending')->latest('id')->first()
            ?? Payment::create([
                'user_id' => $session->user_id,
                'charging_session_id' => $session->id,
                'type' => 'charging',
                'amount' => $session->total_cost,
                'status' => 'pending',
            ]);
    }

    protected function assertPayable(User $user, ChargingSession $session): void
    {
        abort_if($session->user_id !== $user->id, 403, 'This charging session does not belong to you.');
        abort_if($session->status !== 'completed', 422, 'Only completed sessions can be paid.');
        abort_if($session->payments()->whereIn('status', ['paid', 'refunded'])->exists(), 422, 'This session is already paid.');
    }
}
