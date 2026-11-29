<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\WalletTransaction;
use App\Services\WalletService;
use Illuminate\Http\Request;

class AdminWalletController extends Controller
{
    public function __construct(protected WalletService $walletService) {}

    public function transactions(Request $request)
    {
        $request->validate([
            'type' => ['nullable', 'in:deposit,charging_payment,refund,adjustment'],
            'user_id' => ['nullable', 'integer'],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $transactions = WalletTransaction::with(['wallet.user:id,full_name,phone', 'performer:id,full_name'])
            ->when($request->type, fn ($q, $type) => $q->where('type', $type))
            ->when($request->user_id, fn ($q, $userId) => $q->whereHas('wallet', fn ($w) => $w->where('user_id', $userId)))
            ->when($request->from, fn ($q, $from) => $q->whereDate('created_at', '>=', $from))
            ->when($request->to, fn ($q, $to) => $q->whereDate('created_at', '<=', $to))
            ->latest('id')
            ->paginate(20)
            ->withQueryString();

        return successResponse('Wallet transactions.', ['transactions' => $transactions]);
    }

    public function show(User $user)
    {
        abort_if(! $user->hasRole('ev-user'), 404, 'Resource not found.');

        $wallet = $this->walletService->getWallet($user);

        return successResponse('Wallet.', [
            'wallet' => $wallet,
            'transactions' => $wallet->transactions()->with('performer:id,full_name')->latest('id')->paginate(20),
        ]);
    }

    public function adjust(Request $request, User $user)
    {
        abort_if(! $user->hasRole('ev-user'), 404, 'Resource not found.');

        $request->validate([
            'amount' => ['required', 'numeric', 'between:-10000,10000', 'not_in:0'],
            'reason' => ['required', 'string', 'max:255'],
        ]);

        $transaction = $this->walletService->adjust($user, (float) $request->amount, $request->reason, $request->user());

        return successResponse('Wallet adjusted.', [
            'transaction' => $transaction,
            'wallet' => $this->walletService->getWallet($user),
        ], 201);
    }
}
