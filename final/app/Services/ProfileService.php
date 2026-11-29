<?php

namespace App\Services;

use App\Models\Reservation;
use App\Models\User;
use App\Notifications\VerifyAdminEmail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class ProfileService
{
    public function __construct(
        protected AuthService $authService,
        protected ReservationService $reservationService,
    ) {}

    public function update(User $user, array $data): array
    {
        $phoneChanged = array_key_exists('phone', $data) && $data['phone'] !== $user->phone;
        $emailChanged = array_key_exists('email', $data) && $data['email'] !== $user->email;

        $user->update($data);

        $notices = [];

        if ($phoneChanged && $user->hasRole('ev-user')) {
            $user->forceFill(['phone_verified_at' => null])->save();
            $this->authService->issueOtp($user);
            $notices[] = 'Phone changed — verify it with the OTP we sent.';
        }

        if ($emailChanged && ! $user->hasRole('ev-user')) {
            $user->forceFill(['email_verified_at' => null])->save();
            $user->notify(new VerifyAdminEmail);
            $notices[] = 'Email changed — confirm it with the link we sent before your next login.';
        }

        return ['user' => $user->fresh(), 'notices' => $notices];
    }

    public function changePassword(User $user, string $currentPassword, string $newPassword): void
    {
        if (! Hash::check($currentPassword, $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['The current password is incorrect.'],
            ]);
        }

        $user->forceFill(['password' => Hash::make($newPassword)])->save();

        $user->tokens()->where('id', '!=', $user->currentAccessToken()->id)->delete();
    }

    public function deleteAccount(User $user, string $password): void
    {
        if (! Hash::check($password, $user->password)) {
            throw ValidationException::withMessages([
                'password' => ['The password is incorrect.'],
            ]);
        }

        abort_unless($user->hasRole('ev-user'), 403, 'Admin accounts can only be disabled by another administrator.');
        abort_if(
            $user->chargingSessions()->where('status', 'active')->exists(),
            422,
            'Stop your active charging session before deleting your account.'
        );
        abort_if(
            $user->chargingSessions()->where('status', 'completed')
                ->whereDoesntHave('payments', fn ($q) => $q->where('status', 'paid'))->exists(),
            422,
            'Please pay your outstanding charging sessions before deleting your account.'
        );

        DB::transaction(function () use ($user) {
            $user->reservations()->whereIn('status', ['pending', 'confirmed'])->get()
                ->each(fn (Reservation $reservation) => $this->reservationService->forceCancel($reservation));

            $user->tokens()->delete();
            $user->deviceTokens()->delete();

            $user->forceFill([
                'status' => 'deleted',
                'phone' => null,
                'email' => null,
                'two_factor_enabled' => false,
            ])->save();
        });
    }
}
