<?php

namespace App\Services;

use App\Models\Book;
use App\Models\User;

class BookAccessService
{
    public function __construct(private readonly SettingsService $settings) {}

    public function previewLimit(Book $book): int
    {
        $limit = (int) ($book->preview_chapters ?: $this->settings->int('preview_chapters'));

        return max(1, $limit);
    }

    public function canReadFull(?User $user, Book $book): bool
    {
        if ($user === null) {
            return false;
        }

        if ($user->isAdmin() || $book->isOwnedBy($user)) {
            return true;
        }

        return $user->hasActiveSubscription();
    }

    /**
     * Unpublished books are invisible to everyone except their author and admins.
     */
    public function ensureVisible(?User $user, Book $book): void
    {
        if ($book->isPublished()) {
            return;
        }

        if ($user && ($user->isAdmin() || $book->isOwnedBy($user))) {
            return;
        }

        abort(404);
    }
}
