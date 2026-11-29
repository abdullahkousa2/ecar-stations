<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateProfileRequest;
use App\Services\ProfileService;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function __construct(protected ProfileService $profileService) {}

    public function update(UpdateProfileRequest $request)
    {
        $result = $this->profileService->update($request->user(), $request->validated());

        return successResponse('Profile updated.', $result);
    }

    public function changePassword(Request $request)
    {
        $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed', 'different:current_password'],
        ]);

        $this->profileService->changePassword($request->user(), $request->current_password, $request->password);

        return successResponse('Password changed — your other devices were signed out.');
    }

    public function destroy(Request $request)
    {
        $request->validate(['password' => ['required', 'string']]);

        $this->profileService->deleteAccount($request->user(), $request->password);

        return successResponse('Your account has been deleted.');
    }
}
