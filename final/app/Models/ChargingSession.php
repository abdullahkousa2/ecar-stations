<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use App\Observers\ChargingSessionObserver;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Casts\Attribute;
use App\Models\Scopes\StationScope;
use Illuminate\Database\Eloquent\Attributes\ScopedBy;


#[ScopedBy([StationScope::class])]
#[Fillable(['user_id','current_soc', 'departed_at', 'overstay_notified_at', 'vehicle_id', 'station_id', 'charger_id', 'reservation_id', 'start_time', 'end_time', 'start_soc', 'target_soc', 'energy_consumed_kwh', 'charging_power_kw', 'price_per_kwh', 'total_cost', 'status'])]
#[ObservedBy([ChargingSessionObserver::class])]
class ChargingSession extends Model
{
           protected $attributes = [
        'energy_consumed_kwh' => 0,
        'total_cost' => 0,
    ];

    protected $appends = ['duration_minutes', 'grace_ends_at'];

    protected function durationMinutes(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->start_time
                ? round($this->start_time->diffInSeconds($this->end_time ?? now()) / 60, 1)
                : null
        );
    }

    protected function graceEndsAt(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->status === 'completed' && $this->end_time && ! $this->departed_at
                ? $this->end_time->copy()->addMinutes(15)
                : null
        );
    }

    protected function summary(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->status !== 'completed' ? null : [
                'duration_minutes' => $this->duration_minutes,
                'start_soc' => $this->start_soc,
                'end_soc' => $this->current_soc,
                'energy_kwh' => $this->energy_consumed_kwh,
                'charging_power_kw' => $this->charging_power_kw,
                'price_per_kwh' => $this->price_per_kwh,
                'total_cost' => $this->total_cost,
                'payment_status' => $this->payment_status,
            ]
        );
    }

    /**
     * paid > refunded > pending > failed — a session can have several attempts
     * (e.g. a failed card then a paid wallet payment); the best outcome wins.
     * Active sessions have no payment yet (null).
     */
    protected function paymentStatus(): Attribute
    {
        return Attribute::make(
            get: function () {
                if ($this->status !== 'completed') {
                    return null;
                }

                $statuses = $this->payments->pluck('status');

                foreach (['paid', 'refunded', 'pending', 'failed'] as $status) {
                    if ($statuses->contains($status)) {
                        return $status;
                    }
                }

                return 'pending';
            }
        );
    }


    protected function casts(): array
    {
        return [
            'current_soc' => 'decimal:2',
            'departed_at' => 'datetime',
            'overstay_notified_at' => 'datetime',

            'start_time' => 'datetime',
            'end_time' => 'datetime',
            'start_soc' => 'decimal:2',
            'target_soc' => 'decimal:2',
            'energy_consumed_kwh' => 'decimal:2',
            'charging_power_kw' => 'decimal:2',
            'price_per_kwh' => 'decimal:2',
            'total_cost' => 'decimal:2',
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

    public function reservation(): BelongsTo
    {
        return $this->belongsTo(Reservation::class);
    }
        public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

}
