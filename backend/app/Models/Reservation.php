<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use App\Observers\ReservationObserver;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use App\Models\Scopes\StationScope;
use Illuminate\Database\Eloquent\Attributes\ScopedBy;

#[ScopedBy([StationScope::class])]
#[ObservedBy([ReservationObserver::class])]
#[Fillable(['user_id', 'vehicle_id','reminded_at' , 'station_id', 'charger_id', 'start_time', 'end_time', 'status'])]
class Reservation extends Model
{
    protected function casts(): array
    {
        return [
            'start_time' => 'datetime',
            'end_time' => 'datetime',
            'reminded_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    public function station(): BelongsTo
    {
        return $this->belongsTo(Station::class);
    }

    public function charger(): BelongsTo
    {
        return $this->belongsTo(Charger::class);
    }

    public function chargingSession(): HasOne
    {
        return $this->hasOne(ChargingSession::class);
    }
}
