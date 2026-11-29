<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreRoleRequest;
use App\Http\Requests\Admin\UpdateRoleRequest;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Illuminate\Support\Str;

class AdminRoleController extends Controller
{
    protected array $fixedRoles = ['super-admin', 'support-staff', 'station-manager', 'ev-user'];

    public function index()
    {
        $roles = Role::with('permissions:id,name')->orderBy('id')->get()
            ->each(fn ($role) => $role->users_count = $role->users()->count());

        return successResponse('Roles.', ['roles' => $roles]);
    }

    /**
     * Grouped by resource for the dashboard's role editor:
     * { "users": ["users.view", "users.create", ...], "reports": ["reports.view"], ... }
     */
    public function permissions()
    {
        $actionOrder = ['view' => 0, 'create' => 1, 'update' => 2, 'delete' => 3];

        $grouped = Permission::orderBy('id')->pluck('name')
            ->groupBy(fn ($name) => Str::before($name, '.'))
            ->map(fn ($names) => $names->sortBy(fn ($name) => $actionOrder[Str::after($name, '.')] ?? 9)->values());

        return successResponse('Permissions.', ['permissions' => $grouped]);
    }

    public function store(StoreRoleRequest $request)
    {
        $role = Role::create(['name' => $request->name, 'guard_name' => 'web']);
        $role->syncPermissions($request->permissions);

        return successResponse('Role created.', ['role' => $role->load('permissions:id,name')], 201);
    }

    public function update(UpdateRoleRequest $request, Role $role)
    {
        abort_if($role->name === 'super-admin', 422, 'The super-admin role always has every permission and cannot be edited.');
        abort_if(
            $request->has('name') && $request->name !== $role->name && in_array($role->name, $this->fixedRoles),
            422,
            'Default roles cannot be renamed.'
        );

        if ($request->has('name')) {
            $role->update(['name' => $request->name]);
        }

        if ($request->has('permissions')) {
            $role->syncPermissions($request->permissions);
        }

        return successResponse('Role updated.', ['role' => $role->load('permissions:id,name')]);
    }

    public function destroy(Role $role)
    {
        abort_if(in_array($role->name, $this->fixedRoles), 422, 'Default roles cannot be deleted.');
        abort_if($role->users()->exists(), 422, 'This role is assigned to users. Reassign them first.');

        $role->delete();

        return successResponse('Role deleted.');
    }
}
