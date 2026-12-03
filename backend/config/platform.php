<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Revenue sharing
    |--------------------------------------------------------------------------
    | PRD v0.1 rule 9: 60% of eligible net subscription revenue is allocated to
    | the author pool; the platform retains 40%.
    */
    'author_pool_share' => (float) env('PLATFORM_AUTHOR_POOL_SHARE', 0.60),

    // Percentage of each payment kept to cover processing fees before the
    // author pool is computed. Payment providers are not finalised yet.
    'processing_fee_percent' => (float) env('PLATFORM_PROCESSING_FEE_PERCENT', 2.5),

    // Amounts are pooled in XAF. Non-XAF payments are converted using these
    // indicative rates until a settlement provider with live FX is wired in.
    'rates_to_xaf' => [
        'XAF' => 1.0,
        'USD' => (float) env('PLATFORM_RATE_USD_XAF', 610),
        'EUR' => (float) env('PLATFORM_RATE_EUR_XAF', 660),
    ],

    'payouts' => [
        'min_amount_xaf' => (float) env('PLATFORM_MIN_PAYOUT_XAF', 10000),
        'currency' => 'XAF',
    ],

    // Qualified reading activity rules (PRD 6.6 / rule 12).
    'reading' => [
        'min_session_seconds' => (int) env('PLATFORM_MIN_SESSION_SECONDS', 30),
        'max_heartbeat_seconds' => (int) env('PLATFORM_MAX_HEARTBEAT_SECONDS', 120),
        'daily_cap_seconds' => (int) env('PLATFORM_DAILY_CAP_SECONDS', 14400),
        'heartbeat_interval_seconds' => 30,
    ],

    'payment' => [
        // "sandbox" simulates a provider so the flow is testable end to end.
        // Register additional drivers in App\Services\Payments\PaymentManager.
        'default' => env('PAYMENT_GATEWAY', 'sandbox'),
        'providers' => [
            'sandbox' => [
                'fee_percent' => (float) env('SANDBOX_FEE_PERCENT', 0),
                'webhook_secret' => env('SANDBOX_WEBHOOK_SECRET'),
            ],
        ],
    ],

    'support_email' => env('PLATFORM_SUPPORT_EMAIL', 'support@libri.cm'),

    'frontend_url' => env('FRONTEND_URL', 'http://localhost:5173'),
];
