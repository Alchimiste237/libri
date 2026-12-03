<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReadingActivity extends Model
{
    protected $fillable = [
        'user_id',
        'book_id',
        'author_id',
        'activity_date',
        'seconds',
    ];

    protected function casts(): array
    {
        return [
            'seconds' => 'integer',
        ];
    }

    /**
     * Store the day as YYYY-MM-DD (SQLite would otherwise keep a datetime)
     * while exposing it as an immutable date to the application.
     */
    protected function activityDate(): Attribute
    {
        return Attribute::make(
            get: fn ($value) => $value ? CarbonImmutable::parse($value)->startOfDay() : null,
            set: fn ($value) => $value instanceof \DateTimeInterface
                ? $value->format('Y-m-d')
                : (string) $value,
        );
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function book(): BelongsTo
    {
        return $this->belongsTo(Book::class);
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }
}
