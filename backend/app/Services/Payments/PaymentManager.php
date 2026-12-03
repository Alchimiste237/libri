<?php

namespace App\Services\Payments;

use InvalidArgumentException;

class PaymentManager
{
    /**
     * Registered provider drivers. Add new providers here.
     *
     * @var array<string, class-string<PaymentGateway>>
     */
    protected array $drivers = [
        'sandbox' => SandboxGateway::class,
    ];

    public function driver(?string $provider = null): PaymentGateway
    {
        $provider = $provider ?: (string) config('platform.payment.default', 'sandbox');

        if (! isset($this->drivers[$provider])) {
            throw new InvalidArgumentException("Unsupported payment provider [{$provider}].");
        }

        return app($this->drivers[$provider]);
    }

    public function providerName(): string
    {
        return (string) config('platform.payment.default', 'sandbox');
    }
}
