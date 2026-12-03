<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RevenuePool extends Model
{
    protected $fillable = [
        'period',
        'gross_amount_xaf',
        'fees_amount_xaf',
        'eligible_amount_xaf',
        'author_pool_xaf',
        'qualified_seconds',
        'status',
        'calculated_at',
    ];

    protected function casts(): array
    {
        return [
            'gross_amount_xaf' => 'decimal:2',
            'fees_amount_xaf' => 'decimal:2',
            'eligible_amount_xaf' => 'decimal:2',
            'author_pool_xaf' => 'decimal:2',
            'calculated_at' => 'datetime',
        ];
    }
}
