<?php

namespace App\Http\Controllers\Author;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookDetailResource;
use App\Http\Resources\BookResource;
use App\Models\Book;
use App\Models\BookChapter;
use App\Models\ReadingActivity;
use App\Services\BookContentExtractor;
use App\Services\SettingsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class AuthorBookController extends Controller
{
    public function __construct(
        private readonly BookContentExtractor $extractor,
        private readonly SettingsService $settings
    ) {}

    public function index(Request $request)
    {
        $filters = $request->validate([
            'status' => ['nullable', 'in:draft,pending,published,rejected'],
            'q' => ['nullable', 'string', 'max:100'],
        ]);

        $books = $request->user()->books()
            ->with('category')
            ->withCount(['chapters', 'reviews'])
            ->withAvg('reviews as rating_avg', 'rating')
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['q'] ?? null, fn ($q, $term) => $q->where('title', 'like', '%'.$term.'%'))
            ->latest()
            ->paginate(12);

        return BookResource::collection($books);
    }

    public function show(Request $request, Book $book)
    {
        $this->authorizeBook($request, $book);

        return new BookDetailResource(
            $book->load(['category', 'chapters'])->loadCount('reviews')->loadAvg('reviews as rating_avg', 'rating')
        );
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:200'],
            'description' => ['required', 'string', 'max:10000'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'language' => ['required', 'in:en,fr'],
            'isbn' => ['nullable', 'string', 'max:32'],
            'published_on' => ['nullable', 'date'],
            'preview_chapters' => ['nullable', 'integer', 'min:1', 'max:5'],
            'copyright_declared' => ['sometimes', 'boolean'],
            'file' => ['required', 'file', 'max:51200'],
            'cover' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        $file = $request->file('file');
        $format = strtolower($file->getClientOriginalExtension());

        if (! in_array($format, ['pdf', 'epub'], true)) {
            throw ValidationException::withMessages(['file' => 'Only PDF and EPUB files are supported.']);
        }

        // Defense in depth: extension check above plus a finfo content sniff.
        // EPUB is a ZIP container, so libmagic may report either
        // application/epub+zip or application/zip depending on the database.
        $mime = (string) $file->getMimeType();
        $allowedMimes = [
            'pdf' => ['application/pdf'],
            'epub' => ['application/epub+zip', 'application/zip', 'application/x-zip-compressed'],
        ];
        if (! in_array($mime, $allowedMimes[$format], true)) {
            throw ValidationException::withMessages(['file' => 'The uploaded file content does not match a valid PDF or EPUB.']);
        }

        $path = $file->store('books/'.$request->user()->id, 'local');
        $coverPath = null;

        try {
            $chapters = $this->extractor->extract(Storage::disk('local')->path($path), $format);

            if ($request->hasFile('cover')) {
                $coverPath = $request->file('cover')->store('covers', 'public');
            }

            $book = DB::transaction(function () use ($request, $data, $path, $format, $coverPath, $chapters) {
                $book = Book::create([
                    'author_id' => $request->user()->id,
                    'category_id' => $data['category_id'] ?? null,
                    'title' => $data['title'],
                    'slug' => Book::makeSlug($data['title']),
                    'description' => $data['description'],
                    'language' => $data['language'],
                    'cover_path' => $coverPath,
                    'file_path' => $path,
                    'file_format' => $format,
                    'isbn' => $data['isbn'] ?? null,
                    'published_on' => $data['published_on'] ?? null,
                    'preview_chapters' => $data['preview_chapters'] ?? $this->settings->int('preview_chapters'),
                    'copyright_declared' => $request->boolean('copyright_declared'),
                    'status' => Book::STATUS_DRAFT,
                    'page_count' => count($chapters),
                    'word_count' => 0,
                ]);

                $this->replaceChapters($book, $chapters);

                return $book;
            });
        } catch (\Throwable $e) {
            Storage::disk('local')->delete($path);
            if ($coverPath) {
                Storage::disk('public')->delete($coverPath);
            }

            throw $e;
        }

        return (new BookResource($book->load('category')->loadCount('chapters')))
            ->response()
            ->setStatusCode(201);
    }

    public function update(Request $request, Book $book)
    {
        $this->authorizeBook($request, $book);
        $this->ensureEditable($book);

        $data = $request->validate([
            'title' => ['sometimes', 'string', 'max:200'],
            'description' => ['sometimes', 'string', 'max:10000'],
            'category_id' => ['sometimes', 'nullable', 'integer', 'exists:categories,id'],
            'language' => ['sometimes', 'in:en,fr'],
            'isbn' => ['sometimes', 'nullable', 'string', 'max:32'],
            'published_on' => ['sometimes', 'nullable', 'date'],
            'preview_chapters' => ['sometimes', 'integer', 'min:1', 'max:5'],
            'copyright_declared' => ['sometimes', 'boolean'],
            'file' => ['sometimes', 'file', 'max:51200'],
            'cover' => ['sometimes', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        $newFile = null;
        $newChapters = null;
        $oldFile = $book->file_path;

        if ($request->hasFile('file')) {
            $format = strtolower($request->file('file')->getClientOriginalExtension());

            if (! in_array($format, ['pdf', 'epub'], true)) {
                throw ValidationException::withMessages(['file' => 'Only PDF and EPUB files are supported.']);
            }

            $newFile = $request->file('file')->store('books/'.$book->author_id, 'local');

            try {
                $newChapters = $this->extractor->extract(Storage::disk('local')->path($newFile), $format);
            } catch (\Throwable $e) {
                Storage::disk('local')->delete($newFile);

                throw $e;
            }
        }

        $oldCover = null;

        if (isset($data['title'])) {
            $data['slug'] = Book::makeSlug($data['title'], $book->id);
        }

        if ($request->hasFile('cover')) {
            $oldCover = $book->cover_path;
            $data['cover_path'] = $request->file('cover')->store('covers', 'public');
        }

        if ($newFile) {
            $data['file_path'] = $newFile;
            $data['file_format'] = strtolower($request->file('file')->getClientOriginalExtension());
        }

        DB::transaction(function () use ($book, $data, $newChapters) {
            $book->update($data);

            if ($newChapters !== null) {
                $book->chapters()->delete();
                $this->replaceChapters($book, $newChapters);
            }
        });

        if ($newFile && $oldFile) {
            Storage::disk('local')->delete($oldFile);
        }

        if ($oldCover) {
            Storage::disk('public')->delete($oldCover);
        }

        return new BookResource($book->fresh()->load('category')->loadCount('chapters'));
    }

    public function submit(Request $request, Book $book)
    {
        $this->authorizeBook($request, $book);

        if (! in_array($book->status, [Book::STATUS_DRAFT, Book::STATUS_REJECTED], true)) {
            throw ValidationException::withMessages(['book' => 'Only drafts or rejected books can be submitted.']);
        }

        if (! $book->copyright_declared) {
            throw ValidationException::withMessages(['copyright_declared' => 'You must declare that you own the rights to publish this book.']);
        }

        if (! $book->chapters()->exists()) {
            throw ValidationException::withMessages(['file' => 'Upload a readable PDF/EPUB before submitting.']);
        }

        $book->update([
            'status' => Book::STATUS_PENDING,
            'submitted_at' => now(),
            'rejection_reason' => null,
        ]);

        return new BookResource($book->fresh()->load('category')->loadCount('chapters'));
    }

    public function destroy(Request $request, Book $book)
    {
        $this->authorizeBook($request, $book);
        $this->ensureEditable($book);

        if ($book->file_path) {
            Storage::disk('local')->delete($book->file_path);
        }

        if ($book->cover_path) {
            Storage::disk('public')->delete($book->cover_path);
        }

        $book->delete();

        return response()->json(['message' => 'Book deleted.']);
    }

    public function stats(Request $request, Book $book)
    {
        $this->authorizeBook($request, $book);

        $activityByDay = ReadingActivity::where('book_id', $book->id)
            ->where('activity_date', '>=', now()->subDays(29)->toDateString())
            ->get(['activity_date', 'seconds'])
            ->groupBy(fn ($row) => $row->activity_date->format('Y-m-d'))
            ->map(fn ($rows, $date) => ['date' => $date, 'seconds' => (int) $rows->sum('seconds')])
            ->sortBy('date')
            ->values();

        return response()->json([
            'book' => new BookResource($book->load('category')->loadCount('chapters')),
            'stats' => [
                'view_count' => (int) $book->view_count,
                'readers' => (int) ReadingActivity::where('book_id', $book->id)->distinct('user_id')->count('user_id'),
                'qualified_seconds' => (int) ReadingActivity::where('book_id', $book->id)->sum('seconds'),
                'rating_avg' => round((float) ($book->reviews()->avg('rating') ?? 0), 2),
                'reviews_count' => $book->reviews()->count(),
            ],
            'activity_last_30_days' => $activityByDay,
        ]);
    }

    private function replaceChapters(Book $book, array $chapters): void
    {
        $wordCount = 0;

        foreach (array_values($chapters) as $index => $chapter) {
            $content = BookChapter::normalizeText($chapter['content']);
            $words = BookChapter::countWords($content);
            $wordCount += $words;

            BookChapter::create([
                'book_id' => $book->id,
                'position' => $index + 1,
                'title' => mb_substr($chapter['title'] ?: 'Chapter '.($index + 1), 0, 190),
                'content' => $content,
                'word_count' => $words,
            ]);
        }

        $book->update([
            'word_count' => $wordCount,
            'page_count' => count($chapters),
        ]);
    }

    private function authorizeBook(Request $request, Book $book): void
    {
        abort_unless($book->author_id === $request->user()->id, 403);
    }

    private function ensureEditable(Book $book): void
    {
        if (! in_array($book->status, [Book::STATUS_DRAFT, Book::STATUS_REJECTED], true)) {
            throw ValidationException::withMessages([
                'book' => 'Published or pending books cannot be edited. Wait for review or contact an administrator.',
            ]);
        }
    }
}
