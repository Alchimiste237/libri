<?php

namespace Tests\Feature;

use App\Models\AuthorEarning;
use App\Models\Book;
use App\Models\Payment;
use App\Models\Payout;
use App\Models\Plan;
use App\Models\ReadingActivity;
use App\Models\User;
use App\Services\EarningsService;
use App\Services\SettingsService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

class EarningsTest extends TestCase
{
    use RefreshDatabase;

    public function test_author_pool_is_sixty_percent_of_net_revenue_and_split_by_reading(): void
    {
        [$authorA, $authorB] = $this->makeAuthorsWithActivity(3000, 1000);

        $period = now()->subMonthNoOverflow()->format('Y-m');

        $pool = app(EarningsService::class)->calculate($period);

        // Gross 10 000, 250 in processing fees, 60% pool = 5 850.
        $this->assertSame('10000.00', $pool->gross_amount_xaf);
        $this->assertSame('250.00', $pool->fees_amount_xaf);
        $this->assertSame('5850.00', $pool->author_pool_xaf);
        $this->assertSame(4000, (int) $pool->qualified_seconds);

        $earnings = AuthorEarning::where('period', $period)->orderBy('author_id')->get();

        $this->assertCount(2, $earnings);
        $this->assertSame('4387.50', $earnings[0]->amount_xaf);
        $this->assertSame('1462.50', $earnings[1]->amount_xaf);
        $this->assertSame(75.0, (float) $earnings[0]->share_percent);

        $this->assertEquals(5850.0, (float) $earnings->sum('amount_xaf'));
        $this->assertSame($authorA->id, $earnings[0]->author_id);
        $this->assertSame($authorB->id, $earnings[1]->author_id);
    }

    public function test_reading_your_own_book_does_not_earn_revenue(): void
    {
        $author = User::factory()->author()->create();
        $book = Book::factory()->create(['author_id' => $author->id]);
        $plan = Plan::factory()->create();

        Payment::create([
            'reference' => 'PAY-'.Str::random(8),
            'user_id' => $author->id,
            'plan_id' => $plan->id,
            'amount' => 3000,
            'currency' => 'XAF',
            'fee_amount' => 0,
            'net_amount_xaf' => 3000,
            'provider' => 'sandbox',
            'status' => 'succeeded',
            'paid_at' => now()->subMonthNoOverflow()->setDay(10),
        ]);

        ReadingActivity::create([
            'user_id' => $author->id,
            'book_id' => $book->id,
            'author_id' => $author->id,
            'activity_date' => now()->subMonthNoOverflow()->setDay(11)->toDateString(),
            'seconds' => 3600,
        ]);

        $pool = app(EarningsService::class)->calculate(now()->subMonthNoOverflow()->format('Y-m'));

        $this->assertSame(0, (int) $pool->qualified_seconds);
        $this->assertSame(0, AuthorEarning::count());
    }

    public function test_payouts_respect_the_threshold_and_can_be_paid_or_released(): void
    {
        [$authorA, $authorB] = $this->makeAuthorsWithActivity(3000, 500);

        $settings = app(SettingsService::class);
        $settings->set('min_payout_xaf', '500');

        foreach ([$authorA, $authorB] as $author) {
            $author->authorProfile()->update([
                'payout_method' => 'mobile_money',
                'payout_provider' => 'MTN Mobile Money',
                'payout_account_name' => $author->name,
                'payout_account_number' => '677000111',
            ]);
        }

        $period = now()->subMonthNoOverflow()->format('Y-m');
        $earnings = app(EarningsService::class);

        $earnings->calculate($period);
        $result = $earnings->runPayouts($period);

        $this->assertCount(2, $result['created']);

        $payoutA = Payout::where('author_id', $authorA->id)->firstOrFail();
        $payoutB = Payout::where('author_id', $authorB->id)->firstOrFail();

        $this->assertGreaterThan(0, (float) $payoutA->amount_xaf);
        $this->assertSame('pending', $payoutA->status);

        // Payout batches cannot be recalculated once they exist.
        $this->expectException(ValidationException::class);

        $earnings->calculate($period);
    }

    public function test_balance_below_threshold_rolls_over(): void
    {
        [$author] = $this->makeAuthorsWithActivity(600, 0);
        $period = now()->subMonthNoOverflow()->format('Y-m');
        $earnings = app(EarningsService::class);
        $earnings->calculate($period);

        app(SettingsService::class)->set('min_payout_xaf', '100000');

        $result = $earnings->runPayouts($period);

        $this->assertCount(0, $result['created']);
        $this->assertSame('below_threshold', $result['skipped'][0]['reason']);
        $this->assertSame(1, AuthorEarning::where('author_id', $author->id)->whereNull('payout_id')->count());
    }

    public function test_processing_and_failing_payouts_update_the_ledger(): void
    {
        [$author] = $this->makeAuthorsWithActivity(3000, 0);
        $author->authorProfile()->update([
            'payout_method' => 'bank',
            'payout_provider' => 'UBA',
            'payout_account_name' => $author->name,
            'payout_account_number' => '1000234567890',
        ]);

        app(SettingsService::class)->set('min_payout_xaf', '100000');

        $period = now()->subMonthNoOverflow()->format('Y-m');
        $earnings = app(EarningsService::class);
        $earnings->calculate($period);
        app(SettingsService::class)->set('min_payout_xaf', '100');

        $result = $earnings->runPayouts($period);
        $payout = $result['created']->first();

        $this->assertNotNull($payout);
        $this->assertSame('pending', $payout->status);

        $earnings->markPayoutFailed($payout, 'Provider rejected the account.');
        $this->assertSame('failed', $payout->fresh()->status);
        $this->assertNull(AuthorEarning::where('author_id', $author->id)->first()->payout_id);

        $retry = $earnings->runPayouts($period);
        $this->assertCount(0, $retry['created'], 'The unique author/period payout prevents a duplicate retry batch.');

        $secondPeriod = now()->format('Y-m');
        $retryNow = $earnings->runPayouts($secondPeriod);
        $this->assertCount(1, $retryNow['created']);
    }

    /**
     * @return array{0: User, 1: User}
     */
    private function makeAuthorsWithActivity(int $authorASeconds, int $authorBSeconds): array
    {
        $plan = Plan::factory()->create();
        $authorA = User::factory()->author()->create();
        $authorB = User::factory()->author()->create();
        $bookA = Book::factory()->create(['author_id' => $authorA->id]);
        $bookB = Book::factory()->create(['author_id' => $authorB->id]);
        $reader = User::factory()->create();

        $paidAt = now()->subMonthNoOverflow()->setDay(10)->setTime(12, 0);
        $activityDay = now()->subMonthNoOverflow()->setDay(12)->toDateString();

        Payment::create([
            'reference' => 'PAY-'.Str::random(8),
            'user_id' => $reader->id,
            'plan_id' => $plan->id,
            'amount' => 6000,
            'currency' => 'XAF',
            'fee_amount' => 150,
            'net_amount_xaf' => 5850,
            'provider' => 'sandbox',
            'method' => 'card',
            'status' => 'succeeded',
            'paid_at' => $paidAt,
        ]);

        Payment::create([
            'reference' => 'PAY-'.Str::random(8),
            'user_id' => User::factory()->create()->id,
            'plan_id' => $plan->id,
            'amount' => 4000,
            'currency' => 'XAF',
            'fee_amount' => 100,
            'net_amount_xaf' => 3900,
            'provider' => 'sandbox',
            'method' => 'mobile_money',
            'status' => 'succeeded',
            'paid_at' => $paidAt,
        ]);

        if ($authorASeconds > 0) {
            ReadingActivity::create([
                'user_id' => $reader->id,
                'book_id' => $bookA->id,
                'author_id' => $authorA->id,
                'activity_date' => $activityDay,
                'seconds' => $authorASeconds,
            ]);
        }

        if ($authorBSeconds > 0) {
            ReadingActivity::create([
                'user_id' => $reader->id,
                'book_id' => $bookB->id,
                'author_id' => $authorB->id,
                'activity_date' => $activityDay,
                'seconds' => $authorBSeconds,
            ]);
        }

        return [$authorA, $authorB];
    }
}
