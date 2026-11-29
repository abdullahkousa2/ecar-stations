<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['code', 'name', 'current', 'power_kw'])]
class ChargingType extends Model
{
    public $timestamps = false;

    public function chargers(): HasMany
    {
        return $this->hasMany(Charger::class);
    }
}
