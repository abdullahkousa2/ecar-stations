<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use App\Models\Scopes\StationScope;
use Illuminate\Database\Eloquent\Attributes\ScopedBy;

#[ScopedBy([StationScope::class])]

#[Fillable(['station_id', 'charging_type_id', 'connector_id', 'code', 'power_kw', 'status'])]
class Charger extends Model
{
    public function station(): BelongsTo
    {
        return $this->belongsTo(Station::class);
    }

    public function chargingType(): BelongsTo
    {
        return $this->belongsTo(ChargingType::class);
    }

    public function connector(): BelongsTo
    {
        return $this->belongsTo(Connector::class);
    }
        public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }

}
