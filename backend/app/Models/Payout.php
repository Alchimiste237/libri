<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payout extends Model
{
    protected $fillable = [
        'reference',
        'author_id',
        'period',
        'amount_xaf',
        'currency',
        'status',
        'method',
        'provider',
        'destination',
        'notes',
        'paid_at',
    ];

    protected function casts(): array
    {
        return [
            'amount_xaf' => 'decimal:2',
            'paid_at' => 'datetime',
        ];
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }
}
