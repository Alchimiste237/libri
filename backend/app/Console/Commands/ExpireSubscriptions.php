<?php

namespace App\Console\Commands;

use App\Services\BillingService;
use Illuminate\Console\Command;

class ExpireSubscriptions extends Command
{
    protected $signature = 'subscriptions:expire';

    protected $description = 'Mark subscriptions whose paid period has ended as expired.';

    public function handle(BillingService $billing): int
    {
        $count = $billing->expireOverdue();

        $this->info("Expired {$count} subscription(s).");

        return self::SUCCESS;
    }
}
