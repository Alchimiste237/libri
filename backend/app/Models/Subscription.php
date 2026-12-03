<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subscription extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_CANCELLED = 'cancelled';

    public const STATUS_EXPIRED = 'expired';

    public const STATUS_PAST_DUE = 'past_due';

    protected $fillable = [
        'user_id',
        'plan_id',
        'status',
        'currency',
        'amount',
        'payment_provider',
        'started_at',
        'current_period_start',
        'current_period_end',
        'cancelled_at',
        'auto_renew',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'current_period_start' => 'datetime',
            'current_period_end' => 'datetime',
            'cancelled_at' => 'datetime',
            'auto_renew' => 'boolean',
            'amount' => 'decimal:2',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(Plan::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function getPlanNameAttribute(): string
    {
        return $this->plan?->localizedName() ?? '';
    }

    public function isActive(): bool
    {
        // Cancelled subscriptions keep access until the paid period ends.
        return in_array($this->status, [self::STATUS_ACTIVE, self::STATUS_CANCELLED], true)
            && $this->current_period_end !== null
            && $this->current_period_end->isFuture();
    }
}
