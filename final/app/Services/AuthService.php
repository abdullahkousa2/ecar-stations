<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use App\Notifications\AdminTwoFactorCode;
use App\Notifications\VerifyAdminEmail;
use Illuminate\Support\Facades\Password;


class AuthService
{
    protected int $otpLifetimeMinutes = 10;

    public function register(array $data): User
    {
        $user = User::create([
            'full_name' => $data['full_name'],
            'phone' => $data['phone'],
            'password' => Hash::make($data['password']),
        ]);

        $user->assignRole('ev-user');
        $this->issueOtp($user);

        return $user;
    }

    public function login(array $credentials): array
    {
        $user = User::where('phone', $credentials['phone'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'phone' => ['The provided credentials are incorrect.'],
            ]);
        }
        abort_if($user->status !== 'active', 403, 'This account has been suspended.');

        if (! $user->phone_verified_at || $user->two_factor_enabled) {
            $this->issueOtp($user);

            return ['user' => $user, 'requires_otp' => true, 'token' => null];
        }

        return ['user' => $user, 'requires_otp' => false, 'token' => $user->createToken('ev-user-token')->plainTextToken];
    }

    public function verifyOtp(string $phone, string $otpCode): array
    {
        $user = User::where('phone', $phone)->first();

        if (! $user || $user->otp_code !== $otpCode || $user->otp_expires_at?->isPast()) {
            throw ValidationException::withMessages([
                'otp_code' => ['The provided OTP is invalid or has expired.'],
            ]);
        }

        $user->forceFill([
            'phone_verified_at' => now(),
            'otp_code' => null,
            'otp_expires_at' => null,
        ])->save();

        return ['user' => $user, 'token' => $user->createToken('ev-user-token')->plainTextToken];
    }

    public function resendOtp(string $phone): void
    {
        $user = User::where('phone', $phone)->firstOrFail();

        $this->issueOtp($user);
    }

    public function forgotPassword(string $phone): void
    {
        $user = User::where('phone', $phone)->firstOrFail();

        $this->issueOtp($user);
    }

    public function resetPassword(string $phone, string $otpCode, string $newPassword): void
    {
        $user = User::where('phone', $phone)->first();

        if (! $user || $user->otp_code !== $otpCode || $user->otp_expires_at?->isPast()) {
            throw ValidationException::withMessages([
                'otp_code' => ['The provided OTP is invalid or has expired.'],
            ]);
        }

        $user->forceFill([
            'password' => Hash::make($newPassword),
            'otp_code' => null,
            'otp_expires_at' => null,
        ])->save();
    }

    public function loginAdmin(array $credentials): array
    {
        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }
        abort_if($user->status !== 'active', 403, 'This account has been suspended.');

        if (! $this->isAdmin($user)) {
            throw ValidationException::withMessages([
                'email' => ['This account is not authorized to access the admin area.'],
            ]);
        }

        if (! $user->email_verified_at) {
            $user->notify(new VerifyAdminEmail);
            abort(403, 'Email not verified — we sent you a new confirmation link.');
        }

        $this->issueAdminTwoFactorCode($user);

        return ['email' => $user->email, 'requires_2fa' => true];
    }

    public function verifyAdminTwoFactor(string $email, string $otpCode): array
    {
        $user = User::where('email', $email)->first();

        if (! $user || ! $this->isAdmin($user) || $user->otp_code !== $otpCode || $user->otp_expires_at?->isPast()) {
            throw ValidationException::withMessages([
                'otp_code' => ['The provided code is invalid or has expired.'],
            ]);
        }
        abort_if($user->status !== 'active', 403, 'This account has been suspended.');

        $user->forceFill(['otp_code' => null, 'otp_expires_at' => null])->save();

        return [
            'user' => $user->load(['roles:id,name', 'station:id,name']),
            'permissions' => $user->getAllPermissions()->pluck('name'),
            'token' => $user->createToken('admin-token')->plainTextToken,
        ];
    }

    public function verifyAdminEmail(User $user, string $hash): void
    {
        abort_if(! hash_equals(sha1((string) $user->email), $hash), 403, 'Invalid verification link.');

        if (! $user->email_verified_at) {
            $user->forceFill(['email_verified_at' => now()])->save();
        }
    }


        public function forgotPasswordAdmin(string $email): string
    {
        return Password::sendResetLink(['email' => $email]);
    }

    public function resetPasswordAdmin(array $data): string
    {
        return Password::reset($data, function (User $user, string $password) {
            $user->forceFill(['password' => Hash::make($password)])->save();
        });
    }



    public function issueOtp(User $user): void
    {
        $otp = (string) random_int(100000, 999999);

        $user->forceFill([
            'otp_code' => $otp,
            'otp_expires_at' => now()->addMinutes($this->otpLifetimeMinutes),
        ])->save();

        // No real SMS gateway configured — stubbed by logging instead.
        Log::info("OTP for {$user->phone}: {$otp} (expires in {$this->otpLifetimeMinutes}m)");
    }
        protected function issueAdminTwoFactorCode(User $user): void
    {
        $code = (string) random_int(100000, 999999);

        $user->forceFill([
            'otp_code' => $code,
            'otp_expires_at' => now()->addMinutes($this->otpLifetimeMinutes),
        ])->save();

        $user->notify(new AdminTwoFactorCode($code, $this->otpLifetimeMinutes));

        // With MAIL_MAILER=log the code is buried inside the logged email HTML;
        // in local development also write it as the log's last, easy-to-find line.
        if (app()->isLocal()) {
            Log::info("Admin 2FA code for {$user->email}: {$code} (expires in {$this->otpLifetimeMinutes}m)");
        }
    }

    public function isAdmin(User $user): bool
    {
        return $user->roles()->where('name', '!=', 'ev-user')->exists();
    }

}
