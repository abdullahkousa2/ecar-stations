<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class RolePermissionSeeder extends Seeder
{
    /**
     * Fixed permission pattern from the Roles & Permissions spec:
     * every resource gets view/create/update/delete, plus a standalone reports.view.
     */
    protected array $resources = [
        'users', 'stations', 'chargers', 'reservations',
        'sessions', 'pricing', 'payments', 'tickets', 'roles',
    ];

    protected array $actions = ['view', 'create', 'update', 'delete'];

    public function run(): void
    {
        foreach ($this->resources as $resource) {
            foreach ($this->actions as $action) {
                Permission::firstOrCreate(['name' => "{$resource}.{$action}"]);
            }
        }
        Permission::firstOrCreate(['name' => 'reports.view']);

        $superAdmin = Role::firstOrCreate(['name' => 'super-admin']);
        $superAdmin->syncPermissions(Permission::all());

        // support-staff, station-manager and ev-user get their permissions
        // assigned later from the dashboard (per spec) — created here with none.
        Role::firstOrCreate(['name' => 'support-staff']);
        Role::firstOrCreate(['name' => 'station-manager']);
        Role::firstOrCreate(['name' => 'ev-user']);
    }
}
