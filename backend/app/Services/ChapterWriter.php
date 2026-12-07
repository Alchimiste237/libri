<?php

namespace App\Services;

use App\Models\Book;
use App\Models\BookChapter;

class ChapterWriter
{
    /**
     * @param  array<int, array{title: string, content: string}>  $chapters
     */
    public function replace(Book $book, array $chapters): void
    {
        $book->chapters()->delete();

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
}
