<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');
// The overlap lock expires after 1 minute (default is 24 h), so a scheduler stopped
// mid-tick (Ctrl+C, closed window) can't freeze the simulator for a day.
Schedule::command('charging:tick')
    ->everyTenSeconds()
    ->withoutOverlapping(1);

Schedule::command('chargers:flag-overstays')->everyMinute();
Schedule::command('reservations:sync')->everyMinute();


