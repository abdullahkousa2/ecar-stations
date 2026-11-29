<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;
use Illuminate\Support\Facades\Log;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\BelongsTo;




#[Fillable(['full_name', 'phone', 'email', 'password', 'status', 'station_id', 'two_factor_enabled'])]
#[Hidden(['password', 'remember_token', 'otp_code', 'otp_expires_at'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, HasApiTokens, HasRoles;


        public function station(): BelongsTo
    {
        return $this->belongsTo(Station::class);
    }
        public function vehicles(): HasMany
    {
        return $this->hasMany(Vehicle::class);
    }

        public function reservations(): HasMany
    {
        return $this->hasMany(Reservation::class);
    }

        public function chargingSessions(): HasMany
    {
        return $this->hasMany(ChargingSession::class);
    }
        public function deviceTokens(): HasMany
    {
        return $this->hasMany(DeviceToken::class);
    }

    public function userNotifications(): HasMany
    {
        return $this->hasMany(UserNotification::class);
    }
        public function favoriteStations(): BelongsToMany
    {
        return $this->belongsToMany(Station::class, 'favorites')->withTimestamps();
    }


        public function wallet(): HasOne
    {
        return $this->hasOne(Wallet::class);
    }
        public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'two_factor_enabled' => 'boolean',
            'phone_verified_at' => 'datetime',
            'email_verified_at' => 'datetime',
            'otp_expires_at' => 'datetime',
            'password' => 'hashed',
        ];
    }
        public function sendPasswordResetNotification($token): void
    {
        Log::info("Password reset token for {$this->email}: {$token}");
    }

}
