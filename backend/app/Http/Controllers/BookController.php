<?php

namespace App\Http\Controllers;

use App\Http\Resources\BookDetailResource;
use App\Http\Resources\BookResource;
use App\Models\Book;
use App\Services\BookAccessService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class BookController extends Controller
{
    public function __construct(private readonly BookAccessService $access) {}

    public function index(Request $request)
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:120'],
            'language' => ['nullable', 'in:en,fr'],
            'sort' => ['nullable', 'in:newest,popular,rating,title'],
            'featured' => ['nullable', 'boolean'],
            'author' => ['nullable', 'integer'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:48'],
        ]);

        $query = Book::query()
            ->published()
            ->with(['author.authorProfile', 'category'])
            ->withCount(['chapters', 'reviews' => fn ($q) => $q->where('is_hidden', false)])
            ->withAvg(['reviews as rating_avg' => fn ($q) => $q->where('is_hidden', false)], 'rating');

        if (! empty($filters['q'])) {
            $term = '%'.$filters['q'].'%';
            $query->where(function ($q) use ($term) {
                $q->where('title', 'like', $term)
                    ->orWhere('description', 'like', $term)
                    ->orWhere('isbn', 'like', $term)
                    ->orWhereHas('author', function ($author) use ($term) {
                        $author->where('name', 'like', $term)
                            ->orWhereHas('authorProfile', fn ($profile) => $profile->where('pen_name', 'like', $term));
                    });
            });
        }

        if (! empty($filters['category'])) {
            $query->whereHas('category', fn ($q) => $q->where('slug', $filters['category']));
        }

        if (! empty($filters['language'])) {
            $query->where('language', $filters['language']);
        }

        if (! empty($filters['author'])) {
            $query->where('author_id', $filters['author']);
        }

        if (isset($filters['featured'])) {
            $query->where('is_featured', $request->boolean('featured'));
        }

        match ($filters['sort'] ?? 'newest') {
            'popular' => $query->orderByDesc('view_count'),
            'rating' => $query->orderByDesc('rating_avg'),
            'title' => $query->orderBy('title'),
            default => $query->orderByDesc(DB::raw('COALESCE(published_at, created_at)')),
        };

        return BookResource::collection($query->paginate($filters['per_page'] ?? 12)->withQueryString());
    }

    public function show(Request $request, Book $book)
    {
        $this->access->ensureVisible($request->user(), $book);

        $book->load([
            'author.authorProfile',
            'category',
            'chapters',
        ])->loadCount([
            'reviews' => fn ($q) => $q->where('is_hidden', false),
            'chapters',
        ])->loadAvg(['reviews as rating_avg' => fn ($q) => $q->where('is_hidden', false)], 'rating');

        if ($book->isPublished() && $request->user()?->id !== $book->author_id) {
            $book->increment('view_count');
            $book->view_count++;
        }

        $related = Book::published()
            ->where('id', '!=', $book->id)
            ->where('category_id', $book->category_id)
            ->with(['author.authorProfile', 'category'])
            ->withCount('chapters')
            ->withAvg('reviews as rating_avg', 'rating')
            ->orderByDesc('view_count')
            ->limit(4)
            ->get();

        $book->setRelation('related', $related);

        return new BookDetailResource($book);
    }

    /**
     * Free preview content: always the first N chapters, no subscription needed.
     */
    public function preview(Request $request, Book $book)
    {
        $this->access->ensureVisible($request->user(), $book);

        $limit = $this->access->previewLimit($book);
        $chapters = $book->chapters()
            ->orderBy('position')
            ->limit($limit)
            ->get(['id', 'position', 'title', 'content', 'word_count']);

        return response()->json([
            'book' => [
                'id' => $book->id,
                'slug' => $book->slug,
                'title' => $book->title,
                'author' => $book->authorName(),
                'language' => $book->language,
                'cover_url' => $book->coverUrl(),
            ],
            'preview_limit' => $limit,
            'chapters' => $chapters,
            'can_read_full' => $this->access->canReadFull($request->user(), $book),
            'total_chapters' => $book->chapters()->count(),
        ]);
    }
}
