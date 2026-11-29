<?php

namespace App\Models;

use App\Observers\SupportTicketObserver;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use App\Models\Scopes\StationScope;
use Illuminate\Database\Eloquent\Attributes\ScopedBy;


#[ScopedBy([StationScope::class])]
#[ObservedBy([SupportTicketObserver::class])]
#[Fillable(['user_id', 'assigned_to', 'category', 'subject', 'description', 'station_id', 'charging_session_id', 'status', 'closed_at'])]
class SupportTicket extends Model
{
    protected function casts(): array
    {
        return [
            'closed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function station(): BelongsTo
    {
        return $this->belongsTo(Station::class);
    }

    public function chargingSession(): BelongsTo
    {
        return $this->belongsTo(ChargingSession::class);
    }

    public function replies(): HasMany
    {
        return $this->hasMany(TicketReply::class);
    }
}
