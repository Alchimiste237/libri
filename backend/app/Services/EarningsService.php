<?php

namespace App\Services;

use App\Models\AuthorEarning;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\ReadingActivity;
use App\Models\RevenuePool;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Server-side revenue accounting (PRD 6.6 / rule 8-11):
 * 60% of eligible net subscription revenue is split between authors in
 * proportion to their qualified reading activity for the period.
 */
class EarningsService
{
    public function __construct(private readonly SettingsService $settings) {}

    /**
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    public function periodBounds(string $period): array
    {
        if (! preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $period)) {
            throw ValidationException::withMessages(['period' => 'Period must use the YYYY-MM format.']);
        }

        $start = CarbonImmutable::createFromFormat('Y-m-d', $period.'-01')->startOfMonth();

        return [$start, $start->endOfMonth()->setTime(23, 59, 59)];
    }

    public function calculate(string $period): RevenuePool
    {
        [$start, $end] = $this->periodBounds($period);

        if (Payout::where('period', $period)->exists()) {
            throw ValidationException::withMessages([
                'period' => 'Payouts already exist for this period; the revenue pool can no longer be recalculated.',
            ]);
        }

        $rates = (array) config('platform.rates_to_xaf');
        $grossXaf = 0.0;
        $feesXaf = 0.0;

        Payment::where('status', Payment::STATUS_SUCCEEDED)
            ->whereBetween('paid_at', [$start, $end])
            ->orderBy('id')
            ->chunk(200, function ($payments) use (&$grossXaf, &$feesXaf, $rates) {
                foreach ($payments as $payment) {
                    $rate = (float) ($rates[$payment->currency] ?? ($payment->currency === 'XAF' ? 1 : 1));
                    $grossXaf += (float) $payment->amount * $rate;
                    $feesXaf += (float) $payment->fee_amount * $rate;
                }
            });

        $authorPoolShare = max(0, min(1, $this->settings->float('author_pool_share')));
        $eligibleXaf = max(0, round($grossXaf - $feesXaf, 2));
        $poolXaf = round($eligibleXaf * $authorPoolShare, 2);

        $activity = ReadingActivity::query()
            ->selectRaw('author_id, SUM(seconds) as seconds')
            ->whereBetween('activity_date', [$start->toDateString(), $end->toDateString()])
            ->whereColumn('user_id', '!=', 'author_id')
            ->groupBy('author_id')
            ->orderBy('author_id')
            ->pluck('seconds', 'author_id');

        $totalSeconds = (int) $activity->sum();

        return DB::transaction(function () use ($period, $grossXaf, $feesXaf, $eligibleXaf, $poolXaf, $activity, $totalSeconds) {
            AuthorEarning::where('period', $period)->whereNull('payout_id')->delete();

            $pool = RevenuePool::updateOrCreate(['period' => $period], [
                'gross_amount_xaf' => round($grossXaf, 2),
                'fees_amount_xaf' => round($feesXaf, 2),
                'eligible_amount_xaf' => $eligibleXaf,
                'author_pool_xaf' => $poolXaf,
                'qualified_seconds' => $totalSeconds,
                'status' => 'calculated',
                'calculated_at' => now(),
            ]);

            if ($totalSeconds > 0 && $poolXaf > 0) {
                $allocated = 0.0;
                $rows = $activity->all();
                $lastAuthorId = array_key_last($rows);

                foreach ($rows as $authorId => $seconds) {
                    $share = $seconds / $totalSeconds;

                    // Give the remaining cents to the last author so rows sum to the pool.
                    $amount = (int) $authorId === (int) $lastAuthorId
                        ? round($poolXaf - $allocated, 2)
                        : round($poolXaf * $share, 2);

                    $allocated += $amount;

                    AuthorEarning::updateOrCreate(
                        ['author_id' => $authorId, 'period' => $period],
                        [
                            'qualified_seconds' => (int) $seconds,
                            'share_percent' => round($share * 100, 4),
                            'pool_amount_xaf' => $poolXaf,
                            'amount_xaf' => $amount,
                            'status' => 'accrued',
                            'payout_id' => null,
                        ]
                    );
                }
            }

            return $pool->fresh();
        });
    }

    /**
     * Create payout batches for every author with an unpaid balance above the
     * threshold. Unpaid balances stay accrued and roll over to the next cycle.
     *
     * @return array{created: Collection<int, Payout>, skipped: array<int, array<string, mixed>>}
     */
    public function runPayouts(string $period): array
    {
        $min = $this->settings->float('min_payout_xaf');

        $balances = AuthorEarning::query()
            ->selectRaw('author_id, SUM(amount_xaf) as balance')
            ->whereNull('payout_id')
            ->where('status', 'accrued')
            ->groupBy('author_id')
            ->orderBy('author_id')
            ->get();

        $created = collect();
        $skipped = [];

        foreach ($balances as $row) {
            $balance = (float) $row->balance;

            if ($balance < $min) {
                $skipped[] = ['author_id' => $row->author_id, 'balance' => $balance, 'reason' => 'below_threshold'];

                continue;
            }

            if (Payout::where('author_id', $row->author_id)->where('period', $period)->exists()) {
                $skipped[] = ['author_id' => $row->author_id, 'balance' => $balance, 'reason' => 'payout_exists'];

                continue;
            }

            $author = User::with('authorProfile')->find($row->author_id);

            if (! $author) {
                continue;
            }

            $profile = $author->authorProfile;

            if (! $profile?->payout_method || ! $profile->payout_account_number) {
                $skipped[] = ['author_id' => $author->id, 'balance' => $balance, 'reason' => 'missing_payout_details'];

                continue;
            }

            DB::transaction(function () use ($author, $profile, $balance, $period, &$created) {
                $payout = Payout::create([
                    'reference' => 'OUT-'.strtoupper(Str::random(10)),
                    'author_id' => $author->id,
                    'period' => $period,
                    'amount_xaf' => round($balance, 2),
                    'currency' => 'XAF',
                    'status' => 'pending',
                    'method' => $profile->payout_method,
                    'provider' => $profile->payout_provider,
                    'destination' => $this->maskDestination($profile->payout_account_number),
                ]);

                AuthorEarning::where('author_id', $author->id)
                    ->whereNull('payout_id')
                    ->where('status', 'accrued')
                    ->update(['payout_id' => $payout->id]);

                $created->push($payout);
            });
        }

        return ['created' => $created, 'skipped' => $skipped];
    }

    public function markPayoutProcessing(Payout $payout): Payout
    {
        $payout->update(['status' => 'processing']);

        return $payout->fresh();
    }

    public function markPayoutPaid(Payout $payout): Payout
    {
        return DB::transaction(function () use ($payout) {
            $payout->update(['status' => 'paid', 'paid_at' => now()]);

            AuthorEarning::where('payout_id', $payout->id)->update(['status' => 'paid']);

            return $payout->fresh();
        });
    }

    public function markPayoutFailed(Payout $payout, ?string $notes = null): Payout
    {
        return DB::transaction(function () use ($payout, $notes) {
            $payout->update(['status' => 'failed', 'notes' => $notes]);

            // Release the earnings so they roll over to the next payout run.
            AuthorEarning::where('payout_id', $payout->id)->update(['payout_id' => null, 'status' => 'accrued']);

            return $payout->fresh();
        });
    }

    /**
     * @return array{total_earned_xaf: float, available_xaf: float, paid_xaf: float, pending_payouts_xaf: float}
     */
    public function authorSummary(User $author): array
    {
        $totalEarned = (float) AuthorEarning::where('author_id', $author->id)->sum('amount_xaf');
        $paid = (float) AuthorEarning::where('author_id', $author->id)->where('status', 'paid')->sum('amount_xaf');
        $available = (float) AuthorEarning::where('author_id', $author->id)
            ->whereNull('payout_id')
            ->where('status', 'accrued')
            ->sum('amount_xaf');
        $pending = (float) Payout::where('author_id', $author->id)
            ->whereIn('status', ['pending', 'processing'])
            ->sum('amount_xaf');

        return [
            'total_earned_xaf' => round($totalEarned, 2),
            'available_xaf' => round($available, 2),
            'paid_xaf' => round($paid, 2),
            'pending_payouts_xaf' => round($pending, 2),
        ];
    }

    private function maskDestination(?string $value): ?string
    {
        if (! $value) {
            return null;
        }

        $length = strlen($value);

        if ($length <= 4) {
            return str_repeat('*', $length);
        }

        return str_repeat('*', max(0, $length - 4)).substr($value, -4);
    }
}
