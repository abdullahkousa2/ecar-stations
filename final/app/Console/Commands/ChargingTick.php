<?php

namespace App\Console\Commands;

use App\Models\ChargingSession;
use App\Services\ChargingSessionService;
use Illuminate\Console\Command;

class ChargingTick extends Command
{
    protected $signature = 'charging:tick';

    protected $description = 'Advance all active charging sessions and auto-stop those that reached their target SOC';

    public function handle(ChargingSessionService $service): int
    {
        $sessions = ChargingSession::with(['vehicle', 'charger'])
            ->where('status', 'active')
            ->get();

        foreach ($sessions as $session) {
            $service->evaluate($session);
        }

        $this->info("Evaluated {$sessions->count()} active session(s).");

        return self::SUCCESS;
    }
}
