<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\ReviewResource;
use App\Models\Review;
use Illuminate\Http\Request;

class AdminReviewController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'book_slug' => ['nullable', 'string'],
            'hidden' => ['nullable', 'boolean'],
        ]);

        $reviews = Review::with(['user', 'book'])
            ->when($filters['book_slug'] ?? null, fn ($q, $slug) => $q->whereHas('book', fn ($b) => $b->where('slug', $slug)))
            ->when(isset($filters['hidden']), fn ($q) => $q->where('is_hidden', $request->boolean('hidden')))
            ->latest()
            ->paginate(20);

        return ReviewResource::collection($reviews);
    }

    public function update(Request $request, Review $review)
    {
        $data = $request->validate([
            'is_hidden' => ['required', 'boolean'],
        ]);

        $review->update(['is_hidden' => $data['is_hidden']]);

        return new ReviewResource($review->fresh()->load(['user', 'book']));
    }
}
