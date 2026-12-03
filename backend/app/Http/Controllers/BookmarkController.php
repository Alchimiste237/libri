<?php

namespace App\Http\Controllers;

use App\Models\Book;
use App\Models\Bookmark;
use Illuminate\Http\Request;

class BookmarkController extends Controller
{
    public function index(Request $request, Book $book)
    {
        return response()->json([
            'data' => Bookmark::where('user_id', $request->user()->id)
                ->where('book_id', $book->id)
                ->orderByDesc('created_at')
                ->get()
                ->map(fn (Bookmark $bookmark) => [
                    'id' => $bookmark->id,
                    'chapter_id' => $bookmark->chapter_id,
                    'label' => $bookmark->label,
                    'percent' => (float) $bookmark->percent,
                    'created_at' => $bookmark->created_at?->toIso8601String(),
                ]),
        ]);
    }

    public function store(Request $request, Book $book)
    {
        $data = $request->validate([
            'chapter_id' => ['nullable', 'integer'],
            'label' => ['nullable', 'string', 'max:120'],
            'percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ]);

        if (! empty($data['chapter_id'])) {
            $belongs = $book->chapters()->whereKey($data['chapter_id'])->exists();
            abort_unless($belongs, 422, 'That chapter does not belong to this book.');
        }

        $bookmark = Bookmark::create([
            'user_id' => $request->user()->id,
            'book_id' => $book->id,
            'chapter_id' => $data['chapter_id'] ?? null,
            'label' => $data['label'] ?? null,
            'percent' => $data['percent'] ?? 0,
        ]);

        return response()->json([
            'data' => [
                'id' => $bookmark->id,
                'chapter_id' => $bookmark->chapter_id,
                'label' => $bookmark->label,
                'percent' => (float) $bookmark->percent,
                'created_at' => $bookmark->created_at?->toIso8601String(),
            ],
        ], 201);
    }

    public function destroy(Request $request, Bookmark $bookmark)
    {
        abort_unless($bookmark->user_id === $request->user()->id, 403);

        $bookmark->delete();

        return response()->json(['message' => 'Bookmark removed.']);
    }
}
