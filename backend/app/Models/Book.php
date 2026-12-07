<?php

namespace App\Models;

use Database\Factories\BookFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Book extends Model
{
    /** @use HasFactory<BookFactory> */
    use HasFactory, SoftDeletes;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_PENDING = 'pending';

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_REJECTED = 'rejected';

    protected $fillable = [
        'author_id',
        'category_id',
        'title',
        'slug',
        'description',
        'language',
        'cover_path',
        'file_path',
        'file_format',
        'isbn',
        'published_on',
        'status',
        'rejection_reason',
        'is_featured',
        'copyright_declared',
        'preview_chapters',
        'page_count',
        'word_count',
        'view_count',
        'submitted_at',
        'published_at',
    ];

    protected function casts(): array
    {
        return [
            'is_featured' => 'boolean',
            'copyright_declared' => 'boolean',
            'published_on' => 'date',
            'published_at' => 'datetime',
            'submitted_at' => 'datetime',
        ];
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'author_id');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function chapters(): HasMany
    {
        return $this->hasMany(BookChapter::class)->orderBy('position');
    }

    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    public function readingActivities(): HasMany
    {
        return $this->hasMany(ReadingActivity::class);
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_PUBLISHED);
    }

    /**
     * Full-text search on MySQL/MariaDB; LIKE fallback for SQLite (tests/dev).
     * Author name / pen name always uses LIKE because they live on other tables.
     */
    public function scopeSearch(Builder $query, string $term): Builder
    {
        $driver = $query->getQuery()->getConnection()->getDriverName();

        return $query->where(function (Builder $q) use ($term, $driver) {
            if (in_array($driver, ['mysql', 'mariadb'], true)) {
                $q->whereFullText(['title', 'description', 'isbn'], $term);
            } else {
                $like = '%'.$term.'%';
                $q->where('title', 'like', $like)
                    ->orWhere('description', 'like', $like)
                    ->orWhere('isbn', 'like', $like);
            }

            $like = '%'.$term.'%';
            $q->orWhereHas('author', function (Builder $author) use ($like) {
                $author->where('name', 'like', $like)
                    ->orWhereHas('authorProfile', fn (Builder $profile) => $profile->where('pen_name', 'like', $like));
            });
        });
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }

    public function isOwnedBy(?User $user): bool
    {
        return $user !== null && $this->author_id === $user->id;
    }

    /**
     * Cover image URL. Covers live on the public disk; original book files never do.
     */
    public function coverUrl(): ?string
    {
        if (! $this->cover_path) {
            return null;
        }

        return url('storage/'.ltrim($this->cover_path, '/'));
    }

    public static function makeSlug(string $title, ?int $ignoreId = null): string
    {
        $base = Str::slug($title) ?: 'book';
        $slug = $base;
        $i = 2;

        while (static::withTrashed()
            ->where('slug', $slug)
            ->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))
            ->exists()
        ) {
            $slug = $base.'-'.$i++;
        }

        return $slug;
    }

    public function authorName(): string
    {
        return $this->author?->authorProfile?->displayName() ?: ($this->author?->name ?? 'Unknown');
    }
}
