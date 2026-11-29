<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    // The Roles & Permissions spec names the first account's role "super-admin".
    public function up(): void
    {
        DB::table('roles')->where('name', 'admin-super')->update(['name' => 'super-admin']);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        DB::table('roles')->where('name', 'super-admin')->update(['name' => 'admin-super']);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
