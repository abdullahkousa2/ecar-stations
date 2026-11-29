<?php

namespace App\Models;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Casts\Attribute;
use App\Models\Scopes\StationScope;
use Illuminate\Database\Eloquent\Attributes\ScopedBy;


#[ScopedBy([StationScope::class])]
#[Fillable(['name', 'description', 'address', 'city', 'latitude', 'longitude', 'working_hours', 'facilities', 'contact_info', 'status'])]
class Station extends Model
{
        protected $appends = ['maps_url'];

    protected function mapsUrl(): Attribute
    {
        return Attribute::make(
            get: fn () => $this->latitude !== null && $this->longitude !== null
                ? "https://www.google.com/maps/search/?api=1&query={$this->latitude},{$this->longitude}"
                : null
        );
    }

    protected function casts(): array
    {
        return [
            'facilities' => 'array',
        ];
    }

    public function chargers(): HasMany
    {
        return $this->hasMany(Charger::class);
    }
        public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

        public function chargingSessions(): HasMany
    {
        return $this->hasMany(ChargingSession::class);
    }

    public function payments(): HasManyThrough
    {
        return $this->hasManyThrough(Payment::class, ChargingSession::class);
    }


}
