<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CreateAdminRequest;
use App\Http\Requests\Admin\UpdateAdminRolesRequest;
use App\Models\User;
use App\Notifications\VerifyAdminEmail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AdminUserController extends Controller
{
        public function index()
    {
        $admins = User::whereHas('roles', fn ($q) => $q->where('name', '!=', 'ev-user'))
            ->with(['roles:id,name', 'station:id,name'])
            ->latest('id')
            ->get();

        return successResponse('Admin accounts.', ['admins' => $admins]);
    }


    public function store(CreateAdminRequest $request)
    {
        $admin = User::create([
            'station_id' => $request->station_id,
            'full_name' => $request->full_name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
        ]);

        $admin->assignRole($request->role);
        $admin->notify(new VerifyAdminEmail);

        return successResponse('Admin account created — a confirmation link was sent to their email.', ['admin' => $admin], 201);

    }

        public function updateRoles(UpdateAdminRolesRequest $request, User $admin)
    {
        $admin->syncRoles($request->roles);

        if ($request->has('station_id')) {
            $admin->update(['station_id' => $request->station_id]);
        }

        return successResponse('Roles updated.', ['admin' => $admin->load(['roles:id,name', 'station:id,name'])]);
    }


    public function destroy(Request $request, User $admin)
    {
        abort_if($admin->is($request->user()), 422, 'You cannot disable your own account.');

        $admin->update(['status' => 'suspended']);
        $admin->tokens()->delete();

        return successResponse('Admin account disabled.');
    }

    /** Re-enable (or disable) a staff account. */
    public function updateStatus(Request $request, User $admin)
    {
        $request->validate(['status' => ['required', 'in:active,suspended']]);
        abort_if(! $admin->roles()->where('name', '!=', 'ev-user')->exists(), 404, 'Resource not found.');
        abort_if($admin->is($request->user()) && $request->status === 'suspended', 422, 'You cannot disable your own account.');

        $admin->update(['status' => $request->status]);

        if ($request->status === 'suspended') {
            $admin->tokens()->delete();
        }

        return successResponse('Admin status updated.', ['admin' => $admin->load(['roles:id,name', 'station:id,name'])]);
    }
}
