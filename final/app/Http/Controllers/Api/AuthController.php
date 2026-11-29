<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Requests\Auth\VerifyOtpRequest;
use App\Models\User;
use App\Services\AuthService;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    public function __construct(protected AuthService $authService) {}

    public function register(RegisterRequest $request)
    {
        $user = $this->authService->register($request->validated());

        return successResponse('Registered — verify your phone with the OTP we sent.', ['user' => $user] + $this->devSms($user->phone), 201);
    }

    /**
     * Local development only: there is no SMS gateway, so the "message" that would have been
     * texted is returned too and the dashboard shows it as a simulated SMS pop-up.
     * Never present when APP_ENV is not "local".
     */
    protected function devSms(string $phone): array
    {
        if (! app()->isLocal()) {
            return [];
        }

        $code = User::where('phone', $phone)->value('otp_code');

        return $code ? ['dev_sms' => [
            'to' => $phone,
            'from' => 'ECar Stations',
            'message' => "Your ECar Stations verification code is {$code}. It expires in 10 minutes.",
        ]] : [];
    }

    public function login(LoginRequest $request)
    {
        $result = $this->authService->login($request->validated());

        if ($result['requires_otp']) {
            return successResponse('OTP sent — verify it to continue.', ['user' => $result['user'], 'requires_otp' => true] + $this->devSms($result['user']->phone));
        }

        return successResponse('Logged in successfully.', ['user' => $result['user'], 'token' => $result['token']]);
    }

    public function verifyOtp(VerifyOtpRequest $request)
    {
        $result = $this->authService->verifyOtp($request->phone, $request->otp_code);

        return successResponse('Phone verified successfully.', ['user' => $result['user'], 'token' => $result['token']]);
    }

    public function resendOtp(Request $request)
    {
        $request->validate(['phone' => ['required', 'string', 'exists:users,phone']]);

        $this->authService->resendOtp($request->phone);

        return successResponse('OTP resent.', $this->devSms($request->phone));
    }

    public function forgotPassword(Request $request)
    {
        $request->validate(['phone' => ['required', 'string', 'exists:users,phone']]);

        $this->authService->forgotPassword($request->phone);

        return successResponse('OTP sent to reset your password.');
    }

    public function resetPassword(Request $request)
    {
        $request->validate([
            'phone' => ['required', 'string', 'exists:users,phone'],
            'otp_code' => ['required', 'string', 'size:6'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $this->authService->resetPassword($request->phone, $request->otp_code, $request->password);

        return successResponse('Password reset successfully.');
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return successResponse('Logged out successfully.');
    }

    public function me(Request $request)
    {
        return successResponse('Current user.', ['user' => $request->user()]);
    }
}
