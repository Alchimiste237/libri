<?php

namespace App\Services\Payments;

use App\Models\Payment;
use Illuminate\Http\Request;

/**
 * Contract every payment provider must implement.
 *
 * The PRD leaves the provider open (MTN/Orange Mobile Money, cards, ...).
 * Adding a provider means adding a driver here and registering it in
 * PaymentManager; the subscription/earnings logic stays unchanged.
 */
interface PaymentGateway
{
    public function key(): string;

    /**
     * Start a charge and return provider details for the client to complete.
     *
     * @return array{provider_reference: string, status: string, checkout: array<string, mixed>}
     */
    public function initiate(Payment $payment): array;

    /**
     * Ask the provider whether a charge has completed.
     */
    public function confirm(Payment $payment): string;

    /**
     * Validate an incoming provider webhook.
     */
    public function verifyWebhook(Request $request): bool;
}
