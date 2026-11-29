<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AdminLoginRequest;
use App\Models\User;
use App\Services\AuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;


class AdminAuthController extends Controller
{
    public function __construct(protected AuthService $authService) {}

        public function login(AdminLoginRequest $request)
    {
        $result = $this->authService->loginAdmin($request->validated());

        return successResponse('Verification code sent to your email.', $result + $this->devEmail($result['email']));
    }

    /**
     * Local development only: mail is written to the log instead of being sent, so the message
     * is returned too and the dashboard shows it as a simulated email pop-up.
     * Never present when APP_ENV is not "local".
     */
    protected function devEmail(string $email): array
    {
        if (! app()->isLocal()) {
            return [];
        }

        $code = User::where('email', $email)->value('otp_code');

        return $code ? ['dev_email' => [
            'channel' => 'email',
            'to' => $email,
            'from' => 'ECar Stations',
            'message' => "Your ECar Stations login code is {$code}. It expires in 10 minutes.",
        ]] : [];
    }

    public function verifyTwoFactor(Request $request)
    {
        $request->validate([
            'email' => ['required', 'email'],
            'otp_code' => ['required', 'string', 'size:6'],
        ]);

        $result = $this->authService->verifyAdminTwoFactor($request->email, $request->otp_code);

        return successResponse('Logged in successfully.', $result);
    }

    public function verifyEmail(User $user, string $hash)
    {
        $this->authService->verifyAdminEmail($user, $hash);

        return successResponse('Email confirmed — you can now sign in to the dashboard.');
    }

    public function forgotPassword(Request $request)
    {
        $request->validate(['email' => ['required', 'email', 'exists:users,email']]);

        $status = $this->authService->forgotPasswordAdmin($request->email);

        return $status === Password::RESET_LINK_SENT
            ? successResponse('Password reset link sent to your email.')
            : errorResponse('Unable to send reset link.', [], 422);
    }

    public function resetPassword(Request $request)
    {
        $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $status = $this->authService->resetPasswordAdmin(
            $request->only('email', 'token', 'password', 'password_confirmation')
        );

        return $status === Password::PASSWORD_RESET
            ? successResponse('Password reset successfully.')
            : errorResponse('Unable to reset password.', [], 422);
    }


    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return successResponse('Logged out successfully.');
    }

    public function me(Request $request)
    {
        $user = $request->user();

        // A token outlives role changes — re-check that this is still an active staff account.
        if ($user->status !== 'active' || ! $this->authService->isAdmin($user)) {
            $user->currentAccessToken()->delete();
            abort(403, 'This account no longer has access to the dashboard.');
        }

        $user->load(['roles:id,name', 'station:id,name']);

        return successResponse('Current admin.', [
            'user' => $user,
            'permissions' => $user->getAllPermissions()->pluck('name'),
        ]);
    }
}
