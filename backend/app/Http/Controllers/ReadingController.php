<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\Bookmark;
use App\Models\ReadingProgress;
use App\Services\BookAccessService;
use App\Services\ReadingService;
use Illuminate\Http\Request;

class ReadingController extends Controller
{
    public function __construct(
        private readonly BookAccessService $access,
        private readonly ReadingService $reading
    ) {}

    /**
     * Full book content for subscribers (or the author/admin). The original
     * uploaded file is never exposed — only normalized chapter text.
     */
    public function show(Request $request, Book $book)
    {
        $this->access->ensureVisible($request->user(), $book);

        if (! $this->access->canReadFull($request->user(), $book)) {
            return response()->json([
                'message' => 'An active subscription is required to read this book.',
                'code' => 'subscription_required',
                'preview_url' => "/api/books/{$book->slug}/preview",
            ], 403);
        }

        $chapters = $book->chapters()->orderBy('position')->get(['id', 'position', 'title', 'content', 'word_count']);
        $progress = ReadingProgress::where('user_id', $request->user()->id)->where('book_id', $book->id)->first();

        return response()->json([
            'book' => [
                'id' => $book->id,
                'slug' => $book->slug,
                'title' => $book->title,
                'author' => $book->authorName(),
                'language' => $book->language,
                'cover_url' => $book->coverUrl(),
                'preview_chapters' => (int) $book->preview_chapters,
            ],
            'chapters' => $chapters,
            'progress' => $progress ? [
                'chapter_id' => $progress->chapter_id,
                'percent' => (float) $progress->percent,
            ] : null,
            'bookmarks' => Bookmark::where('user_id', $request->user()->id)
                ->where('book_id', $book->id)
                ->latest()
                ->get()
                ->map(fn (Bookmark $bookmark) => [
                    'id' => $bookmark->id,
                    'chapter_id' => $bookmark->chapter_id,
                    'label' => $bookmark->label,
                    'percent' => (float) $bookmark->percent,
                ]),
            'watermark' => $request->user()->email.' · LBR-'.$request->user()->id,
            'heartbeat_interval' => (int) config('platform.reading.heartbeat_interval_seconds', 30),
        ]);
    }

    /**
     * Reading activity heartbeat used for author revenue.
     */
    public function heartbeat(Request $request)
    {
        $data = $request->validate([
            'book_slug' => ['required', 'string'],
            'chapter_id' => ['nullable', 'integer'],
            'seconds' => ['required', 'integer', 'min:1', 'max:3600'],
            'percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ]);

        $book = Book::where('slug', $data['book_slug'])->firstOrFail();
        $this->access->ensureVisible($request->user(), $book);

        $chapter = null;
        if (! empty($data['chapter_id'])) {
            $chapter = $book->chapters()->whereKey($data['chapter_id'])->first();
            abort_unless($chapter, 422, 'That chapter does not belong to this book.');
        }

        $result = $this->reading->heartbeat(
            $request->user(),
            $book,
            $chapter,
            (int) $data['seconds'],
            isset($data['percent']) ? (float) $data['percent'] : null,
            $request->ip()
        );

        return response()->json($result);
    }
}
