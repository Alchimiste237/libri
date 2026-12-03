<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use App\Services\Payments\PaymentManager;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BillingService
{
    public function __construct(private readonly PaymentManager $payments) {}

    /**
     * Create (or reuse) a subscription and start a provider charge.
     *
     * @return array{payment: Payment, subscription: Subscription, checkout: array<string, mixed>}
     */
    public function checkout(User $user, Plan $plan, string $currency, string $method, ?string $phone = null): array
    {
        $currency = strtoupper($currency);
        $method = strtolower($method);

        if (! in_array($currency, Plan::SUPPORTED_CURRENCIES, true)) {
            throw ValidationException::withMessages(['currency' => 'Unsupported currency.']);
        }

        if (! in_array($method, ['mobile_money', 'card'], true)) {
            throw ValidationException::withMessages(['method' => 'Choose mobile money or a bank card.']);
        }

        if (! $plan->is_active) {
            throw ValidationException::withMessages(['plan_id' => 'This plan is not available.']);
        }

        // Abandoned checkouts should not block a new attempt.
        $user->payments()
            ->where('status', Payment::STATUS_PENDING)
            ->where('created_at', '<', now()->subMinutes(30))
            ->update(['status' => Payment::STATUS_FAILED]);

        return DB::transaction(function () use ($user, $plan, $currency, $method, $phone) {
            $subscription = $this->subscriptionFor($user, $plan, $currency, $plan->priceFor($currency));

            $payment = Payment::create([
                'reference' => Payment::newReference(),
                'user_id' => $user->id,
                'subscription_id' => $subscription->id,
                'plan_id' => $plan->id,
                'amount' => $plan->priceFor($currency),
                'currency' => $currency,
                'provider' => $this->payments->providerName(),
                'method' => $method,
                'phone' => $phone,
                'status' => Payment::STATUS_PENDING,
            ]);

            $gateway = $this->payments->driver($payment->provider);
            $intent = $gateway->initiate($payment);

            $payment->update([
                'provider_reference' => $intent['provider_reference'],
                'status' => $intent['status'],
                'meta' => ['checkout' => $intent['checkout']],
            ]);

            return [
                'payment' => $payment->fresh(),
                'subscription' => $subscription->fresh(),
                'checkout' => $intent['checkout'],
            ];
        });
    }

    private function subscriptionFor(User $user, Plan $plan, string $currency, float $amount): Subscription
    {
        $current = $user->subscriptions()
            ->whereIn('status', [Subscription::STATUS_ACTIVE, Subscription::STATUS_CANCELLED])
            ->where('current_period_end', '>', now())
            ->latest('current_period_end')
            ->first();

        if ($current) {
            // The plan only changes once the new payment settles.
            return $current;
        }

        return Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $plan->id,
            'status' => Subscription::STATUS_PENDING,
            'currency' => $currency,
            'amount' => $amount,
            'auto_renew' => true,
        ]);
    }

    /**
     * Confirm a pending payment with its provider (sandbox: instant).
     */
    public function confirm(User $user, Payment $payment): Payment
    {
        if ($payment->user_id !== $user->id) {
            abort(404);
        }

        if ($payment->isSucceeded()) {
            return $payment;
        }

        $status = $this->payments->driver($payment->provider)->confirm($payment);

        return $status === Payment::STATUS_SUCCEEDED
            ? $this->settle($payment)
            : tap($payment)->update(['status' => $status]);
    }

    /**
     * Record a successful charge and grant/extend access. Idempotent.
     */
    public function settle(Payment $payment): Payment
    {
        return DB::transaction(function () use ($payment) {
            $payment = Payment::lockForUpdate()->findOrFail($payment->id);

            if ($payment->isSucceeded()) {
                return $payment;
            }

            $rate = (float) config('platform.rates_to_xaf')[$payment->currency] ?? 1.0;
            $grossXaf = (float) $payment->amount * $rate;
            $feePercent = (float) config('platform.processing_fee_percent');
            $feeXaf = round($grossXaf * $feePercent / 100, 2);

            $payment->update([
                'status' => Payment::STATUS_SUCCEEDED,
                'fee_amount' => round((float) $payment->amount * $feePercent / 100, 2),
                'net_amount_xaf' => round($grossXaf - $feeXaf, 2),
                'paid_at' => now(),
            ]);

            $subscription = $payment->subscription ?: Subscription::create([
                'user_id' => $payment->user_id,
                'plan_id' => $payment->plan_id,
                'status' => Subscription::STATUS_PENDING,
            ]);

            $plan = $payment->plan;
            $now = now();
            $samePlan = (int) $subscription->plan_id === (int) $payment->plan_id;
            $stillRunning = $subscription->current_period_end?->isFuture()
                && in_array($subscription->status, [Subscription::STATUS_ACTIVE, Subscription::STATUS_CANCELLED], true);

            $periodStart = $samePlan && $stillRunning ? $subscription->current_period_end : $now;
            $periodEnd = (clone $periodStart)->addDays(max(1, $plan->interval_days));

            $subscription->update([
                'plan_id' => $plan->id,
                'status' => Subscription::STATUS_ACTIVE,
                'currency' => $payment->currency,
                'amount' => $payment->amount,
                'payment_provider' => $payment->provider,
                'started_at' => $subscription->started_at ?? $now,
                'current_period_start' => $periodStart,
                'current_period_end' => $periodEnd,
                'cancelled_at' => null,
            ]);

            return $payment->fresh();
        });
    }

    public function cancel(Subscription $subscription): Subscription
    {
        if (! in_array($subscription->status, [Subscription::STATUS_ACTIVE, Subscription::STATUS_PAST_DUE], true)) {
            throw ValidationException::withMessages(['subscription' => 'This subscription cannot be cancelled.']);
        }

        $subscription->update([
            'status' => Subscription::STATUS_CANCELLED,
            'auto_renew' => false,
            'cancelled_at' => now(),
        ]);

        return $subscription->fresh();
    }

    /**
     * Expire subscriptions whose paid period has ended (run daily).
     */
    public function expireOverdue(): int
    {
        return Subscription::whereIn('status', [
            Subscription::STATUS_ACTIVE,
            Subscription::STATUS_CANCELLED,
            Subscription::STATUS_PAST_DUE,
        ])
            ->whereNotNull('current_period_end')
            ->where('current_period_end', '<', now())
            ->update(['status' => Subscription::STATUS_EXPIRED]);
    }
}
