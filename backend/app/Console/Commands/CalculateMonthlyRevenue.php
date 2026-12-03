<?php

namespace App\Console\Commands;

use App\Services\EarningsService;
use Illuminate\Console\Command;

class CalculateMonthlyRevenue extends Command
{
    protected $signature = 'earnings:calculate {period? : YYYY-MM (defaults to last month)}';

    protected $description = 'Calculate the monthly subscription revenue pool and author earnings.';

    public function handle(EarningsService $earnings): int
    {
        $period = $this->argument('period') ?: now()->subMonthNoOverflow()->format('Y-m');

        $pool = $earnings->calculate($period);

        $this->info("Period {$period}: pool {$pool->author_pool_xaf} XAF from {$pool->eligible_amount_xaf} XAF eligible revenue ({$pool->qualified_seconds}s qualified reading).");

        return self::SUCCESS;
    }
}
