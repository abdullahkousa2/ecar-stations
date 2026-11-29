<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'charging_current', 'max_power_kw', 'status'])]
class Connector extends Model
{
    public $timestamps = false;

    protected function casts(): array
    {
        return [
            'max_power_kw' => 'decimal:2',
        ];
    }

    public function vehicles(): BelongsToMany
    {
        return $this->belongsToMany(Vehicle::class);
    }

    public function chargers(): HasMany
    {
        return $this->hasMany(Charger::class);
    }
}
