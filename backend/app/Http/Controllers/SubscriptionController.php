<?php

namespace App\Http\Controllers;

use App\Http\Resources\PaymentResource;
use App\Http\Resources\SubscriptionResource;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use App\Services\BillingService;
use Illuminate\Http\Request;

class SubscriptionController extends Controller
{
    public function __construct(private readonly BillingService $billing) {}

    public function current(Request $request)
    {
        $subscription = $request->user()->subscriptions()
            ->with('plan')
            ->latest('current_period_end')
            ->first();

        return response()->json([
            'subscription' => $subscription ? new SubscriptionResource($subscription) : null,
            'has_access' => $request->user()->hasActiveSubscription(),
        ]);
    }

    public function checkout(Request $request)
    {
        $data = $request->validate([
            'plan_id' => ['required', 'integer', 'exists:plans,id'],
            'currency' => ['required', 'in:XAF,USD,EUR,xaf,usd,eur'],
            'method' => ['required', 'in:mobile_money,card'],
            'phone' => ['nullable', 'required_if:method,mobile_money', 'string', 'max:30'],
        ]);

        $plan = Plan::findOrFail($data['plan_id']);

        $result = $this->billing->checkout(
            $request->user(),
            $plan,
            $data['currency'],
            $data['method'],
            $data['phone'] ?? null
        );

        return response()->json([
            'payment' => new PaymentResource($result['payment']->load('plan')),
            'subscription' => new SubscriptionResource($result['subscription']->load('plan')),
            'checkout' => $result['checkout'],
        ], 201);
    }

    public function cancel(Request $request, Subscription $subscription)
    {
        abort_unless($subscription->user_id === $request->user()->id, 403);

        $cancelled = $this->billing->cancel($subscription);

        return response()->json([
            'message' => 'Subscription cancelled. Access continues until the end of the paid period.',
            'subscription' => new SubscriptionResource($cancelled->load('plan')),
        ]);
    }

    public function payments(Request $request)
    {
        return PaymentResource::collection(
            $request->user()->payments()->with('plan')->latest()->paginate(12)
        );
    }

    public function confirm(Request $request, string $reference)
    {
        $payment = Payment::where('reference', $reference)->firstOrFail();

        abort_unless($payment->user_id === $request->user()->id, 403);

        $settled = $this->billing->confirm($request->user(), $payment);

        return response()->json([
            'payment' => new PaymentResource($settled->load('plan')),
            'subscription' => $settled->subscription
                ? new SubscriptionResource($settled->subscription->fresh()->load('plan'))
                : null,
            'has_access' => $request->user()->hasActiveSubscription(),
        ]);
    }
}
