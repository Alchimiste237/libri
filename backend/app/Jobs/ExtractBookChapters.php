<?php

namespace App\Jobs;

use App\Models\Book;
use App\Services\BookContentExtractor;
use App\Services\ChapterWriter;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Throwable;

class ExtractBookChapters implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 120;

    public function __construct(public readonly int $bookId) {}

    public function handle(BookContentExtractor $extractor, ChapterWriter $writer): void
    {
        $book = Book::find($this->bookId);

        if (! $book || ! $book->file_path || ! $book->file_format) {
            return;
        }

        $absolutePath = Storage::disk('local')->path($book->file_path);

        if (! is_file($absolutePath)) {
            report(new \RuntimeException("Book file missing for extraction: {$book->id}"));

            return;
        }

        $chapters = $extractor->extract($absolutePath, $book->file_format);
        $writer->replace($book, $chapters);
    }

    public function failed(?Throwable $exception): void
    {
        report($exception ?? new \RuntimeException('Book chapter extraction failed.'));
    }
}
