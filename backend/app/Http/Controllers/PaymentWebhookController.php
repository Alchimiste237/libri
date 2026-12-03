<?php

namespace App\Http\Controllers;

use App\Models\Payment;
use App\Services\BillingService;
use App\Services\Payments\PaymentManager;
use Illuminate\Http\Request;

class PaymentWebhookController extends Controller
{
    public function __construct(
        private readonly PaymentManager $payments,
        private readonly BillingService $billing
    ) {}

    public function handle(Request $request, string $provider)
    {
        $gateway = $this->payments->driver($provider);

        abort_unless($gateway->verifyWebhook($request), 401, 'Invalid webhook signature.');

        $reference = $request->input('provider_reference');
        $status = $request->input('status');

        $payment = Payment::where('provider', $provider)
            ->where('provider_reference', $reference)
            ->firstOrFail();

        if ($status === Payment::STATUS_SUCCEEDED) {
            $this->billing->settle($payment);
        } elseif (in_array($status, [Payment::STATUS_FAILED, Payment::STATUS_REFUNDED], true)) {
            $payment->update(['status' => $status]);
        }

        return response()->json(['received' => true]);
    }
}
