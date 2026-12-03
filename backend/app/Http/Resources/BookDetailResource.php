<?php

namespace App\Http\Resources;

use App\Services\BookAccessService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BookDetailResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $access = app(BookAccessService::class);
        $previewLimit = $access->previewLimit($this->resource);

        return array_merge((new BookResource($this->resource))->resolve($request), [
            'copyright_declared' => (bool) $this->copyright_declared,
            'can_read_full' => $access->canReadFull($user, $this->resource),
            'chapters' => $this->chapters->map(fn ($chapter) => [
                'id' => $chapter->id,
                'position' => $chapter->position,
                'title' => $chapter->title,
                'word_count' => $chapter->word_count,
                'is_preview' => $chapter->position <= $previewLimit,
            ])->values(),
            'related' => BookResource::collection($this->whenLoaded('related')),
            'saved_in_library' => $this->when(
                $user !== null,
                fn () => $user->libraryItems()->where('book_id', $this->id)->exists()
            ),
        ]);
    }
}
