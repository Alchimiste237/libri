<?php

namespace App\Http\Controllers;

use App\Http\Resources\BookResource;
use App\Models\Book;
use App\Models\LibraryItem;
use App\Models\ReadingProgress;
use Illuminate\Http\Request;

class LibraryController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();

        $items = LibraryItem::where('user_id', $user->id)
            ->whereHas('book', fn ($q) => $q->published())
            ->with(['book.author.authorProfile', 'book.category'])
            ->latest()
            ->paginate(12);

        $progress = ReadingProgress::where('user_id', $user->id)
            ->whereIn('book_id', $items->pluck('book_id'))
            ->get()
            ->keyBy('book_id');

        $items->through(function (LibraryItem $item) use ($request, $progress) {
            $entry = $progress->get($item->book_id);

            return array_merge((new BookResource($item->book))->resolve($request), [
                'saved_in_library' => true,
                'reading_progress' => $entry ? [
                    'chapter_id' => $entry->chapter_id,
                    'percent' => (float) $entry->percent,
                    'last_read_at' => $entry->last_read_at?->toIso8601String(),
                ] : null,
            ]);
        });

        return $items;
    }

    public function toggle(Request $request, Book $book)
    {
        abort_unless($book->isPublished(), 404);

        $existing = LibraryItem::where('user_id', $request->user()->id)
            ->where('book_id', $book->id)
            ->first();

        if ($existing) {
            $existing->delete();

            return response()->json(['saved' => false]);
        }

        LibraryItem::create([
            'user_id' => $request->user()->id,
            'book_id' => $book->id,
        ]);

        return response()->json(['saved' => true]);
    }
}
