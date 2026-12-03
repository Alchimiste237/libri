<?php

namespace App\Http\Controllers;

use App\Http\Resources\BookResource;
use App\Http\Resources\CategoryResource;
use App\Http\Resources\PlanResource;
use App\Models\Book;
use App\Models\Category;
use App\Models\Plan;
use App\Models\User;
use Illuminate\Http\Request;

class CatalogueController extends Controller
{
    public function home(Request $request)
    {
        $base = fn () => Book::published()
            ->with(['author.authorProfile', 'category'])
            ->withCount(['chapters', 'reviews' => fn ($q) => $q->where('is_hidden', false)])
            ->withAvg(['reviews as rating_avg' => fn ($q) => $q->where('is_hidden', false)], 'rating');

        return response()->json([
            'featured' => BookResource::collection(
                $base()->where('is_featured', true)->orderByDesc('published_at')->limit(6)->get()
            ),
            'new_releases' => BookResource::collection(
                $base()->orderByDesc('published_at')->limit(6)->get()
            ),
            'popular' => BookResource::collection(
                $base()->orderByDesc('view_count')->limit(6)->get()
            ),
            'categories' => CategoryResource::collection(
                Category::withCount(['books' => fn ($q) => $q->published()])->orderBy('sort_order')->get()
            ),
            'plans' => PlanResource::collection(Plan::where('is_active', true)->orderBy('sort_order')->get()),
        ]);
    }

    public function categories()
    {
        return CategoryResource::collection(
            Category::withCount(['books' => fn ($q) => $q->published()])->orderBy('sort_order')->get()
        );
    }

    public function plans()
    {
        return PlanResource::collection(Plan::where('is_active', true)->orderBy('sort_order')->get());
    }

    public function author(Request $request, $id)
    {
        $author = User::where('role', 'author')
            ->with('authorProfile')
            ->withCount(['books' => fn ($q) => $q->published()])
            ->findOrFail($id);

        $books = Book::published()
            ->where('author_id', $author->id)
            ->with(['author.authorProfile', 'category'])
            ->withCount('chapters')
            ->withAvg('reviews as rating_avg', 'rating')
            ->orderByDesc('published_at')
            ->paginate(12);

        return response()->json([
            'author' => [
                'id' => $author->id,
                'name' => $author->authorProfile?->displayName() ?: $author->name,
                'bio' => $author->authorProfile?->bio,
                'books_count' => $author->books_count,
                'joined_at' => $author->created_at?->toIso8601String(),
            ],
            'books' => BookResource::collection($books)->response()->getData(true),
        ]);
    }
}
