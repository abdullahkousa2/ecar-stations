<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\StripePaymentService;
use Illuminate\Http\Request;

class StripeWebhookController extends Controller
{
    public function __invoke(Request $request, StripePaymentService $stripePaymentService)
    {
        $stripePaymentService->handleWebhook($request->getContent(), $request->header('Stripe-Signature'));

        return response()->json(['received' => true]);
    }
}
