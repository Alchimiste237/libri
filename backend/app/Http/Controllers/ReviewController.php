<?php

namespace App\Http\Controllers;

use App\Http\Resources\ReviewResource;
use App\Models\Book;
use App\Models\Review;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function index(Book $book)
    {
        abort_unless($book->isPublished(), 404);

        return ReviewResource::collection(
            $book->reviews()
                ->where('is_hidden', false)
                ->with('user')
                ->latest()
                ->paginate(10)
        );
    }

    public function store(Request $request, Book $book)
    {
        abort_unless($book->isPublished(), 404);
        abort_if($book->isOwnedBy($request->user()), 422, 'You cannot review your own book.');

        $data = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:2000'],
        ]);

        $review = Review::updateOrCreate(
            ['user_id' => $request->user()->id, 'book_id' => $book->id],
            ['rating' => $data['rating'], 'comment' => $data['comment'] ?? null, 'is_hidden' => false]
        );

        return (new ReviewResource($review->load('user')))->response()->setStatusCode(201);
    }

    public function destroy(Request $request, Review $review)
    {
        abort_unless($review->user_id === $request->user()->id, 403);

        $review->delete();

        return response()->json(['message' => 'Review removed.']);
    }
}
