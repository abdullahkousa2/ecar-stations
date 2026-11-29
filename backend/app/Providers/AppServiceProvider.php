<?php

namespace App\Providers;

use Illuminate\Foundation\DevCommands;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // What `composer dev` / `php artisan dev` runs: the API, the scheduler that drives the
        // charging simulator, and the React dashboard. (Laravel's defaults — queue worker and Vite
        // for Blade assets — are not used by this project.)
        DevCommands::withoutDefaultCommands();
        DevCommands::artisan('serve', 'api');
        DevCommands::artisan('schedule:work', 'scheduler');

        if (is_file(base_path('../dashboard/package.json'))) {
            DevCommands::register('npm --prefix ../dashboard run dev', 'dashboard');
        }
    }
}
