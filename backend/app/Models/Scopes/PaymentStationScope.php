<?php

namespace App\Models\Scopes;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;

class PaymentStationScope implements Scope
{
    /**
     * Payments have no station_id of their own — a station-bound staff member only sees
     * payments for sessions at their station. whereHas() applies ChargingSession's
     * StationScope, and wallet deposits (no session) are excluded for them.
     */
    public function apply(Builder $builder, Model $model): void
    {
        if (auth()->user()?->station_id) {
            $builder->whereHas('chargingSession');
        }
    }
}
