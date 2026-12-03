<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReadingSession extends Model
{
    protected $fillable = [
        'user_id',
        'book_id',
        'chapter_id',
        'seconds',
        'is_qualified',
        'flag_reason',
        'ip',
        'started_at',
        'ended_at',
    ];

    protected function casts(): array
    {
        return [
            'is_qualified' => 'boolean',
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
            'seconds' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function book(): BelongsTo
    {
        return $this->belongsTo(Book::class);
    }
}
