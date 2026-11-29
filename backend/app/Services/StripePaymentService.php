<?php

namespace App\Services;

use App\Models\ChargingSession;
use App\Models\Payment;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Stripe\Exception\ApiErrorException;
use Stripe\Exception\SignatureVerificationException;
use Stripe\PaymentIntent;
use Stripe\StripeClient;
use Stripe\Webhook;
use UnexpectedValueException;

class StripePaymentService
{
    protected ?StripeClient $stripe = null;

    public function __construct(protected WalletService $walletService)
    {
    }

    // Built on first use, so the app still works (cash and wallet) when no Stripe key is set.
    protected function client(): StripeClient
    {
        abort_if(! config('services.stripe.secret'), 503, 'Card payments are not configured.');

        return $this->stripe ??= new StripeClient(config('services.stripe.secret'));
    }

    public function createIntent(User $user, float $amount, string $type, ?ChargingSession $session = null, ?Payment $payment = null): array
    {
        abort_if($amount < 0.5, 422, 'Card payments must be at least $0.50.');

        // A charging session passes its pending payment record; deposits get a fresh one.
        if ($payment) {
            $payment->update(['method' => 'stripe']);
        } else {
            $payment = Payment::create([
                'user_id' => $user->id,
                'charging_session_id' => $session?->id,
                'type' => $type,
                'amount' => $amount,
                'method' => 'stripe',
            ]);
        }

        try {
            $intent = $this->client()->paymentIntents->create([
                'amount' => (int) round($amount * 100),
                'currency' => config('services.stripe.currency'),
                'automatic_payment_methods' => ['enabled' => true, 'allow_redirects' => 'never'],
                'metadata' => ['payment_id' => $payment->id, 'type' => $type],
            ], ['idempotency_key' => "payment-{$payment->id}"]);
        } catch (ApiErrorException $e) {
            $payment->update(['status' => 'failed']);
            abort(502, 'Payment provider error: '.$e->getMessage());
        }

        $payment->update(['transaction_reference' => $intent->id]);

        return ['payment' => $payment, 'client_secret' => $intent->client_secret];
    }

    /**
     * Refunds a card payment back to the card. Returns the Stripe refund id.
     */
    public function refund(Payment $payment): string
    {
        abort_if(! $payment->transaction_reference, 422, 'This card payment has no Stripe reference.');

        try {
            $refund = $this->client()->refunds->create(
                ['payment_intent' => $payment->transaction_reference, 'metadata' => ['payment_id' => $payment->id]],
                ['idempotency_key' => "refund-payment-{$payment->id}"]
            );
        } catch (ApiErrorException $e) {
            abort(502, 'Payment provider error: '.$e->getMessage());
        }

        return $refund->id;
    }

    public function handleWebhook(string $payload, ?string $signature): void
    {
        try {
            $event = Webhook::constructEvent($payload, (string) $signature, config('services.stripe.webhook_secret'));
        } catch (SignatureVerificationException|UnexpectedValueException) {
            abort(400, 'Invalid webhook signature.');
        }

        match ($event->type) {
            'payment_intent.succeeded' => $this->markPaid($event->data->object),
            'payment_intent.payment_failed' => $this->markFailed($event->data->object),
            default => null,
        };
    }

    protected function markPaid(PaymentIntent $intent): void
    {
        DB::transaction(function () use ($intent) {
            $payment = Payment::where('transaction_reference', $intent->id)->lockForUpdate()->first();

            if (! $payment || $payment->status === 'paid') {
                return;
            }

            $payment->update(['status' => 'paid', 'paid_at' => now()]);

            if ($payment->type === 'wallet_deposit') {
                $this->walletService->credit($payment->user, (float) $payment->amount, 'deposit', $intent->id);
            }
        });
    }

        protected function markFailed(PaymentIntent $intent): void
    {
        $payment = Payment::where('transaction_reference', $intent->id)
            ->where('status', 'pending')
            ->first();

        $payment?->update(['status' => 'failed']);
    }

}
