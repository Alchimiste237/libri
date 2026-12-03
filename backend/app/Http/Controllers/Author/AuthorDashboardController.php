<?php

namespace App\Http\Controllers\Author;

use App\Http\Controllers\Controller;
use App\Http\Resources\AuthorEarningResource;
use App\Http\Resources\BookResource;
use App\Http\Resources\PayoutResource;
use App\Models\AuthorEarning;
use App\Models\Book;
use App\Models\Payout;
use App\Models\ReadingActivity;
use App\Services\EarningsService;
use Illuminate\Http\Request;

class AuthorDashboardController extends Controller
{
    public function __construct(private readonly EarningsService $earnings) {}

    public function index(Request $request)
    {
        $author = $request->user();
        $bookIds = $author->books()->pluck('id');

        $monthStart = now()->startOfMonth()->toDateString();

        $readingSecondsThisMonth = (int) ReadingActivity::where('author_id', $author->id)
            ->where('activity_date', '>=', $monthStart)
            ->sum('seconds');

        $readers = (int) ReadingActivity::where('author_id', $author->id)
            ->distinct('user_id')
            ->count('user_id');

        $monthlyActivity = ReadingActivity::where('author_id', $author->id)
            ->where('activity_date', '>=', now()->subMonths(5)->startOfMonth()->toDateString())
            ->get(['activity_date', 'seconds'])
            ->groupBy(fn ($row) => $row->activity_date->format('Y-m'))
            ->map(fn ($rows, $period) => [
                'period' => $period,
                'seconds' => (int) $rows->sum('seconds'),
            ])
            ->sortBy('period')
            ->values();

        $recentBooks = $author->books()
            ->with(['category'])
            ->withCount('chapters')
            ->withAvg('reviews as rating_avg', 'rating')
            ->latest()
            ->limit(5)
            ->get();

        $topBooks = ReadingActivity::where('author_id', $author->id)
            ->selectRaw('book_id, SUM(seconds) as seconds, COUNT(DISTINCT user_id) as readers')
            ->groupBy('book_id')
            ->orderByDesc('seconds')
            ->limit(5)
            ->get()
            ->map(function ($row) {
                $book = Book::withTrashed()->find($row->book_id);

                return [
                    'book_id' => $row->book_id,
                    'title' => $book?->title ?? 'Deleted book',
                    'slug' => $book?->slug,
                    'seconds' => (int) $row->seconds,
                    'readers' => (int) $row->readers,
                ];
            });

        return response()->json([
            'stats' => [
                'books_total' => $bookIds->count(),
                'books_published' => $author->books()->where('status', Book::STATUS_PUBLISHED)->count(),
                'books_pending' => $author->books()->where('status', Book::STATUS_PENDING)->count(),
                'books_rejected' => $author->books()->where('status', Book::STATUS_REJECTED)->count(),
                'total_views' => (int) $author->books()->sum('view_count'),
                'readers' => $readers,
                'reading_seconds_this_month' => $readingSecondsThisMonth,
            ],
            'earnings' => $this->earnings->authorSummary($author),
            'monthly_activity' => $monthlyActivity,
            'top_books' => $topBooks,
            'recent_books' => BookResource::collection($recentBooks),
            'latest_payouts' => PayoutResource::collection(
                Payout::where('author_id', $author->id)->latest()->limit(3)->get()
            ),
        ]);
    }

    public function earnings(Request $request)
    {
        $author = $request->user();

        $rows = AuthorEarning::where('author_id', $author->id)
            ->orderByDesc('period')
            ->paginate(12);

        return response()->json([
            'summary' => $this->earnings->authorSummary($author),
            'earnings' => AuthorEarningResource::collection($rows)->response()->getData(true),
            'payouts' => PayoutResource::collection(
                Payout::where('author_id', $author->id)->orderByDesc('created_at')->limit(12)->get()
            ),
        ]);
    }

    public function payouts(Request $request)
    {
        return PayoutResource::collection(
            Payout::where('author_id', $request->user()->id)->latest()->paginate(12)
        );
    }
}
