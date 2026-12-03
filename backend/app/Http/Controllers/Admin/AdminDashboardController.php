<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\BookResource;
use App\Http\Resources\PaymentResource;
use App\Models\Book;
use App\Models\CopyrightComplaint;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\ReadingActivity;
use App\Models\Subscription;
use App\Models\User;
use App\Services\SettingsService;
use Illuminate\Http\Request;

class AdminDashboardController extends Controller
{
    public function __construct(private readonly SettingsService $settings) {}

    public function index()
    {
        $monthStart = now()->startOfMonth();

        $activeSubscriptions = Subscription::whereIn('status', ['active', 'cancelled'])
            ->where('current_period_end', '>', now())
            ->count();

        return response()->json([
            'stats' => [
                'users_total' => User::count(),
                'readers' => User::where('role', 'reader')->count(),
                'authors' => User::where('role', 'author')->count(),
                'suspended' => User::where('status', 'suspended')->count(),
                'books_total' => Book::count(),
                'books_published' => Book::where('status', Book::STATUS_PUBLISHED)->count(),
                'books_pending' => Book::where('status', Book::STATUS_PENDING)->count(),
                'books_rejected' => Book::where('status', Book::STATUS_REJECTED)->count(),
                'active_subscriptions' => $activeSubscriptions,
                'revenue_this_month_xaf' => round((float) Payment::where('status', 'succeeded')
                    ->where('paid_at', '>=', $monthStart)->sum('net_amount_xaf'), 2),
                'payments_this_month' => Payment::where('status', 'succeeded')
                    ->where('paid_at', '>=', $monthStart)->count(),
                'reading_minutes_this_month' => (int) round(ReadingActivity::where('activity_date', '>=', $monthStart->toDateString())->sum('seconds') / 60),
                'open_complaints' => CopyrightComplaint::whereIn('status', ['open', 'reviewing'])->count(),
                'pending_payouts_xaf' => round((float) Payout::whereIn('status', ['pending', 'processing'])->sum('amount_xaf'), 2),
            ],
            'moderation_queue' => BookResource::collection(
                Book::where('status', Book::STATUS_PENDING)
                    ->with(['author.authorProfile', 'category'])
                    ->oldest('submitted_at')
                    ->limit(5)
                    ->get()
            ),
            'latest_payments' => PaymentResource::collection(
                Payment::with(['user', 'plan'])->latest()->limit(5)->get()
            ),
            'settings' => $this->settings->all(),
        ]);
    }

    public function settings()
    {
        return response()->json(['settings' => $this->settings->all()]);
    }

    public function updateSettings(Request $request)
    {
        $data = $request->validate([
            'platform_name' => ['sometimes', 'string', 'max:120'],
            'author_pool_share' => ['sometimes', 'numeric', 'min:0', 'max:1'],
            'processing_fee_percent' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'min_payout_xaf' => ['sometimes', 'numeric', 'min:0'],
            'preview_chapters' => ['sometimes', 'integer', 'min:1', 'max:5'],
            'support_email' => ['sometimes', 'email', 'max:190'],
            'copyright_policy' => ['sometimes', 'string', 'max:5000'],
        ]);

        foreach ($data as $key => $value) {
            $this->settings->set($key, $value);
        }

        return response()->json(['settings' => $this->settings->all()]);
    }
}
