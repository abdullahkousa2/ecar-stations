<?php

namespace App\Services;

use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use Illuminate\Support\Facades\DB;

class WalletService
{
    public function getWallet(User $user): Wallet
    {
        return $user->wallet()->firstOrCreate();
    }

    public function credit(User $user, float $amount, string $type, ?string $reference = null, ?string $description = null, ?User $performer = null): WalletTransaction
    {
        return DB::transaction(function () use ($user, $amount, $type, $reference, $description, $performer) {
            $wallet = $this->lockWallet($user);

            $wallet->balance = $wallet->balance + $amount;
            $wallet->save();

            return $this->record($wallet, $amount, $type, 'credit', $reference, $description, $performer);
        });
    }

    public function debit(User $user, float $amount, string $type, ?string $reference = null, ?string $description = null, ?User $performer = null): WalletTransaction
    {
        return DB::transaction(function () use ($user, $amount, $type, $reference, $description, $performer) {
            $wallet = $this->lockWallet($user);

            abort_if($wallet->balance < $amount, 422, 'Insufficient wallet balance.');

            $wallet->balance = $wallet->balance - $amount;
            $wallet->save();

            return $this->record($wallet, $amount, $type, 'debit', $reference, $description, $performer);
        });
    }

    /**
     * Manual correction by an admin (FR-090 "Adjustment"): a positive amount credits
     * the wallet, a negative one debits it. The reason and the admin are kept for audit.
     */
    public function adjust(User $user, float $amount, string $reason, User $admin): WalletTransaction
    {
        abort_if($amount == 0, 422, 'The adjustment amount cannot be zero.');

        return $amount > 0
            ? $this->credit($user, $amount, 'adjustment', "ADJ-ADMIN-{$admin->id}", $reason, $admin)
            : $this->debit($user, abs($amount), 'adjustment', "ADJ-ADMIN-{$admin->id}", $reason, $admin);
    }

    protected function lockWallet(User $user): Wallet
    {
        $walletId = $this->getWallet($user)->id;

        return Wallet::whereKey($walletId)->lockForUpdate()->first();
    }

    protected function record(Wallet $wallet, float $amount, string $type, string $direction, ?string $reference, ?string $description = null, ?User $performer = null): WalletTransaction
    {
        return $wallet->transactions()->create([
            'type' => $type,
            'direction' => $direction,
            'amount' => $amount,
            'balance_after' => $wallet->balance,
            'reference' => $reference,
            'description' => $description,
            'performed_by' => $performer?->id,
        ]);
    }
}
