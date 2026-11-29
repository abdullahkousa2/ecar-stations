<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateEvUserRequest;
use App\Http\Requests\Admin\UpdateUserStatusRequest;
use App\Models\User;
use Illuminate\Http\Request;

class AdminEvUserController extends Controller
{
    public function index(Request $request)
    {
        $users = User::role('ev-user')
            ->withCount(['vehicles', 'chargingSessions'])
            ->when($request->search, fn ($q, $search) => $q->where(fn ($q) => $q
                ->where('full_name', 'like', "%{$search}%")
                ->orWhere('phone', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")))
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        return successResponse('EV users.', ['users' => $users]);
    }

    public function show(User $user)
    {
        abort_if(! $user->hasRole('ev-user'), 404, 'Resource not found.');

        $user->load(['vehicles.connectors', 'wallet'])->loadCount(['chargingSessions', 'reservations']);

        return successResponse('EV user.', ['user' => $user]);
    }

    public function update(UpdateEvUserRequest $request, User $user)
    {
        abort_if(! $user->hasRole('ev-user'), 404, 'Resource not found.');

        $phoneChanged = $request->has('phone') && $request->phone !== $user->phone;

        $user->update($request->validated());

        // A number changed by support must be confirmed by its owner with an OTP on next login.
        if ($phoneChanged) {
            $user->forceFill(['phone_verified_at' => null])->save();
        }

        return successResponse('User updated.', ['user' => $user->fresh()]);
    }

    public function updateStatus(UpdateUserStatusRequest $request, User $user)
    {
        abort_if(! $user->hasRole('ev-user'), 404, 'Resource not found.');

        $user->update(['status' => $request->status]);

        if ($request->status === 'suspended') {
            $user->tokens()->delete();
        }

        return successResponse('User status updated.', ['user' => $user]);
    }
}
