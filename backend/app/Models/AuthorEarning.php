<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuthorEarning extends Model
{
    protected $fillable = [
        'author_id',
        'period',
        'qualified_seconds',
        'share_percent',
        'pool_amount_xaf',
        'amount_xaf',
        'status',
        'payout_id',
    ];

    protected function casts(): array
    {
        return [
            'qualified_seconds' => 'integer',
            'share_percent' => 'decimal:4',
            'pool_amount_xaf' => 'decimal:2',
            'amount_xaf' => 'decimal:2',
        ];
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function payout(): BelongsTo
    {
        return $this->belongsTo(Payout::class);
    }
}
