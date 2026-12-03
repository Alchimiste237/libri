<?php

namespace App\Console\Commands;

use App\Services\EarningsService;
use Illuminate\Console\Command;

class RunMonthlyPayouts extends Command
{
    protected $signature = 'payouts:run {period? : YYYY-MM (defaults to last month)}';

    protected $description = 'Create author payout batches for unpaid balances above the threshold.';

    public function handle(EarningsService $earnings): int
    {
        $period = $this->argument('period') ?: now()->subMonthNoOverflow()->format('Y-m');

        $result = $earnings->runPayouts($period);

        $this->info("Created {$result['created']->count()} payout batch(es) for {$period}.");

        foreach ($result['skipped'] as $skip) {
            $this->line("Skipped author #{$skip['author_id']} ({$skip['reason']}, balance {$skip['balance']} XAF).");
        }

        return self::SUCCESS;
    }
}
