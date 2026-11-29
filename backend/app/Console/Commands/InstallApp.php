<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Spatie\Permission\Models\Role;

/**
 * One-step local setup: creates the tables and loads the starting data.
 * Safe to run again — a database that already has its roles is left alone — so the
 * start launcher (`npm start`) and `composer setup` can both call it every time.
 * `migrate --force` also creates the MySQL database itself when it does not exist yet.
 */
class InstallApp extends Command
{
    protected $signature = 'app:install
        {--demo : Also load the demo data (30 drivers, 60 days of activity) on a new database}';

    protected $description = 'Create the tables and load the starting data (safe to run again)';

    public function handle(): int
    {
        if (app()->isProduction()) {
            $this->components->error('app:install only runs on a local setup. On a server use: php artisan migrate --force && php artisan db:seed --force');

            return self::FAILURE;
        }

        $this->call('migrate', ['--force' => true]);

        if (Role::count() > 0) {
            $this->components->info('The starting data is already loaded — nothing to seed.');

            return self::SUCCESS;
        }

        $this->components->info('Loading the starting data (roles, connectors, stations, chargers, prices, first admin)');
        $this->call('db:seed', ['--force' => true]);

        if ($this->option('demo')) {
            $this->components->info('Loading the demo data (30 drivers, 60 days of activity)');
            $this->call('db:seed', ['--class' => 'DemoDataSeeder', '--force' => true]);
        }

        return self::SUCCESS;
    }
}
