<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

#[Fillable(['manufacturer', 'model', 'year', 'battery_capacity_kwh', 'ac_max_power_kw', 'dc_max_power_kw', 'is_default'])]
class Vehicle extends Model
{
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function connectors(): BelongsToMany
    {
        return $this->belongsToMany(Connector::class);
    }
}
