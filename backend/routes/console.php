<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Subscription lifecycle: expire unpaid periods every night.
Schedule::command('subscriptions:expire')->dailyAt('00:15');

// Monthly money cycle (PRD 6.6): pool calculation, then payout batches.
Schedule::command('earnings:calculate')->monthlyOn(1, '02:00');
Schedule::command('payouts:run')->monthlyOn(1, '03:00');
