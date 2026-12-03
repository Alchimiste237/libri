<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuthorProfile extends Model
{
    protected $fillable = [
        'user_id',
        'pen_name',
        'bio',
        'payout_method',
        'payout_provider',
        'payout_account_name',
        'payout_account_number',
        'payout_currency',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function displayName(): string
    {
        return $this->pen_name ?: $this->user->name;
    }
}
