<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

class GenerateApiDocs extends Command
{
    protected $signature = 'docs:generate';

    protected $description = 'Generate the API docs (public/docs) with real example responses from the demo data';

    /**
     * Scribe calls every GET endpoint to capture an example response. One token must reach both
     * driver and admin routes, so the demo driver holds super-admin only while the docs are built.
     */
    public function handle(): int
    {
        $driver = User::where('phone', '0944000001')->first();

        if (! $driver) {
            $this->error('Demo data missing — run: php artisan db:seed --class=DemoDataSeeder');

            return self::FAILURE;
        }

        $hadRole = $driver->hasRole('super-admin');
        $token = $driver->createToken('api-docs');

        try {
            $driver->assignRole('super-admin');
            config(['scribe.auth.use_value' => $token->plainTextToken]);

            return $this->call('scribe:generate', ['--force' => true]);
        } finally {
            if (! $hadRole) {
                $driver->removeRole('super-admin');
            }
            $token->accessToken->delete();
        }
    }
}
