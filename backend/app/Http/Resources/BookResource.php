<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'title' => $this->title,
            'description' => $this->description,
            'language' => $this->language,
            'cover_url' => $this->coverUrl(),
            'file_format' => $this->file_format,
            'isbn' => $this->isbn,
            'published_on' => $this->published_on?->toDateString(),
            'status' => $this->status,
            'is_featured' => (bool) $this->is_featured,
            'preview_chapters' => (int) $this->preview_chapters,
            'page_count' => (int) $this->page_count,
            'word_count' => (int) $this->word_count,
            'view_count' => (int) $this->view_count,
            'rating_avg' => isset($this->rating_avg) ? round((float) $this->rating_avg, 2) : null,
            'reviews_count' => $this->whenCounted('reviews'),
            'chapters_count' => $this->whenCounted('chapters'),
            'published_at' => $this->published_at?->toIso8601String(),
            'submitted_at' => $this->submitted_at?->toIso8601String(),
            'rejection_reason' => $this->when($this->status === 'rejected', $this->rejection_reason),
            'author' => $this->whenLoaded('author', fn () => [
                'id' => $this->author->id,
                'name' => $this->authorName(),
                'bio' => $this->author->authorProfile?->bio,
            ]),
            'category' => $this->whenLoaded('category', fn () => $this->category ? [
                'id' => $this->category->id,
                'slug' => $this->category->slug,
                'name' => $this->category->localizedName(),
            ] : null),
            'is_owned' => $this->isOwnedBy($user),
        ];
    }
}
