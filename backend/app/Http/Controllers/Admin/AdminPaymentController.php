<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\PaymentResource;
use App\Http\Resources\SubscriptionResource;
use App\Models\Payment;
use App\Models\Subscription;
use Illuminate\Http\Request;

class AdminPaymentController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'status' => ['nullable', 'in:pending,processing,succeeded,failed,refunded'],
            'q' => ['nullable', 'string', 'max:100'],
            'method' => ['nullable', 'in:mobile_money,card'],
        ]);

        $payments = Payment::query()
            ->with(['user', 'plan'])
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['method'] ?? null, fn ($q, $method) => $q->where('method', $method))
            ->when($filters['q'] ?? null, function ($query, $term) {
                $query->where(fn ($q) => $q->where('reference', 'like', "%{$term}%")
                    ->orWhereHas('user', fn ($u) => $u->where('email', 'like', "%{$term}%")->orWhere('name', 'like', "%{$term}%")));
            })
            ->latest()
            ->paginate(20);

        return response()->json([
            'payments' => PaymentResource::collection($payments)->response()->getData(true),
            'totals' => [
                'succeeded_count' => Payment::where('status', 'succeeded')->count(),
                'net_xaf' => round((float) Payment::where('status', 'succeeded')->sum('net_amount_xaf'), 2),
                'this_month_net_xaf' => round((float) Payment::where('status', 'succeeded')
                    ->where('paid_at', '>=', now()->startOfMonth())->sum('net_amount_xaf'), 2),
            ],
        ]);
    }

    public function subscriptions(Request $request)
    {
        $filters = $request->validate([
            'status' => ['nullable', 'in:pending,active,cancelled,expired,past_due'],
            'q' => ['nullable', 'string', 'max:100'],
        ]);

        $subscriptions = Subscription::query()
            ->with(['plan', 'user'])
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['q'] ?? null, fn ($q, $term) => $q->whereHas(
                'user',
                fn ($u) => $u->where('email', 'like', "%{$term}%")->orWhere('name', 'like', "%{$term}%")
            ))
            ->latest()
            ->paginate(20);

        return SubscriptionResource::collection($subscriptions);
    }
}
