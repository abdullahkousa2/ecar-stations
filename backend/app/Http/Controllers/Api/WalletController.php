<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\WalletService;
use App\Http\Requests\WalletDepositRequest;
use App\Services\StripePaymentService;

use Illuminate\Http\Request;

class WalletController extends Controller
{
        public function __construct(
        protected WalletService $walletService,
        protected StripePaymentService $stripePaymentService
    ) {}


    public function show(Request $request)
    {
        $wallet = $this->walletService->getWallet($request->user());

        return successResponse('Wallet.', ['wallet' => $wallet]);
    }

    public function transactions(Request $request)
    {
        $transactions = $this->walletService->getWallet($request->user())
            ->transactions()
            ->latest('id')
            ->paginate(20);

        return successResponse('Wallet transactions.', ['transactions' => $transactions]);
    }
        public function deposit(WalletDepositRequest $request)
    {
        $result = $this->stripePaymentService->createIntent(
            $request->user(),
            (float) $request->validated('amount'),
            'wallet_deposit'
        );

        return successResponse('Deposit intent created. Confirm it with the client secret.', $result, 201);
    }

}
