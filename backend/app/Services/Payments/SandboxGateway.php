<?php

namespace App\Services\Payments;

use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Simulated provider used until a Mobile Money/card provider is selected.
 * It exercises the full payment -> subscription activation path in development.
 */
class SandboxGateway implements PaymentGateway
{
    public function key(): string
    {
        return 'sandbox';
    }

    public function initiate(Payment $payment): array
    {
        return [
            'provider_reference' => 'SBX-'.strtoupper(Str::random(12)),
            'status' => Payment::STATUS_PENDING,
            'checkout' => [
                'mode' => 'sandbox',
                'message' => 'Sandbox gateway: no real money moves. Confirm the payment to activate the subscription.',
                'confirm_endpoint' => '/payments/'.$payment->reference.'/confirm',
            ],
        ];
    }

    public function confirm(Payment $payment): string
    {
        return Payment::STATUS_SUCCEEDED;
    }

    public function verifyWebhook(Request $request): bool
    {
        $secret = (string) config('platform.payment.providers.sandbox.webhook_secret', '');
        $signature = (string) $request->header('X-Sandbox-Signature');

        // No shared secret configured means the demo webhook stays closed.
        if ($secret === '' || $signature === '') {
            return false;
        }

        $expected = hash_hmac('sha256', $request->getContent(), $secret);

        return hash_equals($expected, $signature);
    }
}
