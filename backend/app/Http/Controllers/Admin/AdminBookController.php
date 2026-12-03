<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookDetailResource;
use App\Http\Resources\BookResource;
use App\Models\Book;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class AdminBookController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'status' => ['nullable', 'in:draft,pending,published,rejected'],
            'q' => ['nullable', 'string', 'max:100'],
            'language' => ['nullable', 'in:en,fr'],
        ]);

        $books = Book::query()
            ->with(['author.authorProfile', 'category'])
            ->withCount('chapters')
            ->withAvg('reviews as rating_avg', 'rating')
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['language'] ?? null, fn ($q, $language) => $q->where('language', $language))
            ->when($filters['q'] ?? null, function ($query, $term) {
                $query->where(fn ($q) => $q->where('title', 'like', "%{$term}%")
                    ->orWhereHas('author', fn ($a) => $a->where('name', 'like', "%{$term}%")));
            })
            ->latest()
            ->paginate(20);

        return BookResource::collection($books);
    }

    public function show(Book $book)
    {
        return new BookDetailResource(
            $book->load(['author.authorProfile', 'category', 'chapters'])
                ->loadCount('reviews')
                ->loadAvg('reviews as rating_avg', 'rating')
        );
    }

    public function approve(Request $request, Book $book)
    {
        if (! in_array($book->status, [Book::STATUS_PENDING, Book::STATUS_REJECTED, Book::STATUS_DRAFT], true)) {
            throw ValidationException::withMessages(['book' => 'Only books awaiting review can be approved.']);
        }

        $book->update([
            'status' => Book::STATUS_PUBLISHED,
            'rejection_reason' => null,
            'published_at' => $book->published_at ?? now(),
            'published_on' => $book->published_on ?? now()->toDateString(),
            'is_featured' => $request->boolean('is_featured', $book->is_featured),
        ]);

        return new BookResource($book->fresh()->load(['author.authorProfile', 'category'])->loadCount('chapters'));
    }

    public function reject(Request $request, Book $book)
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:2000'],
        ]);

        $book->update([
            'status' => Book::STATUS_REJECTED,
            'rejection_reason' => $data['reason'],
            'published_at' => null,
        ]);

        return new BookResource($book->fresh()->load(['author.authorProfile', 'category'])->loadCount('chapters'));
    }

    public function unpublish(Request $request, Book $book)
    {
        $data = $request->validate([
            'reason' => ['required', 'string', 'max:2000'],
        ]);

        if ($book->status !== Book::STATUS_PUBLISHED) {
            throw ValidationException::withMessages(['book' => 'Only published books can be taken down.']);
        }

        $book->update([
            'status' => Book::STATUS_REJECTED,
            'rejection_reason' => $data['reason'],
            'published_at' => null,
            'is_featured' => false,
        ]);

        return new BookResource($book->fresh()->load(['author.authorProfile', 'category'])->loadCount('chapters'));
    }

    public function feature(Request $request, Book $book)
    {
        $book->update(['is_featured' => $request->boolean('is_featured')]);

        return new BookResource($book->fresh()->load(['author.authorProfile', 'category'])->loadCount('chapters'));
    }
}
