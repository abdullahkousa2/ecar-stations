<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use App\Observers\PaymentObserver;
use Illuminate\Database\Eloquent\Attributes\ObservedBy;
use App\Models\Scopes\PaymentStationScope;
use Illuminate\Database\Eloquent\Attributes\ScopedBy;


#[Fillable(['user_id', 'charging_session_id', 'type', 'amount', 'method', 'status', 'transaction_reference', 'paid_at', 'refunded_at', 'refund_reason', 'refund_reference'])]
#[ObservedBy([PaymentObserver::class])]
#[ScopedBy([PaymentStationScope::class])]
class Payment extends Model
{
    protected $attributes = [
        'status' => 'pending',
    ];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'paid_at' => 'datetime',
            'refunded_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function chargingSession(): BelongsTo
    {
        return $this->belongsTo(ChargingSession::class);
    }
}
