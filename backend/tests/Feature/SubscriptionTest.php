<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\BookChapter;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SubscriptionTest extends TestCase
{
    use RefreshDatabase;

    public function test_checkout_and_confirmation_activate_a_subscription(): void
    {
        $user = User::factory()->create();
        $plan = Plan::factory()->create();
        Sanctum::actingAs($user);

        $checkout = $this->postJson('/api/subscriptions/checkout', [
            'plan_id' => $plan->id,
            'currency' => 'XAF',
            'method' => 'mobile_money',
            'phone' => '677123456',
        ])->assertCreated()
            ->assertJsonPath('payment.status', 'pending')
            ->assertJsonPath('payment.amount', 3000)
            ->assertJsonStructure(['checkout' => ['confirm_endpoint']]);

        $reference = $checkout->json('payment.reference');

        $this->assertDatabaseHas('payments', [
            'reference' => $reference,
            'status' => 'pending',
            'currency' => 'XAF',
        ]);

        $confirm = $this->postJson("/api/payments/{$reference}/confirm")
            ->assertOk()
            ->assertJsonPath('payment.status', 'succeeded')
            ->assertJsonPath('has_access', true);

        $subscription = Subscription::firstOrFail();

        $this->assertSame('active', $subscription->status);
        $this->assertTrue($subscription->current_period_end->isFuture());
        $this->assertNotNull($confirm->json('subscription.current_period_end'));

        // Confirming again must not extend the paid period twice.
        $periodEnd = $subscription->current_period_end;

        $this->postJson("/api/payments/{$reference}/confirm")->assertOk();

        $this->assertTrue($periodEnd->equalTo($subscription->fresh()->current_period_end));
        $this->assertSame(1, Payment::count());
    }

    public function test_other_users_cannot_confirm_someone_elses_payment(): void
    {
        $owner = User::factory()->create();
        $plan = Plan::factory()->create();
        Sanctum::actingAs($owner);

        $reference = $this->postJson('/api/subscriptions/checkout', [
            'plan_id' => $plan->id,
            'currency' => 'USD',
            'method' => 'card',
        ])->assertCreated()->json('payment.reference');

        Sanctum::actingAs(User::factory()->create());

        $this->postJson("/api/payments/{$reference}/confirm")->assertForbidden();
    }

    public function test_cancelling_keeps_access_until_the_period_ends_then_expires(): void
    {
        $user = User::factory()->create();
        $plan = Plan::factory()->create();
        $subscription = Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $plan->id,
            'status' => 'active',
            'currency' => 'XAF',
            'amount' => 3000,
            'started_at' => now(),
            'current_period_start' => now(),
            'current_period_end' => now()->addDays(10),
        ]);

        Sanctum::actingAs($user);

        $this->postJson("/api/subscriptions/{$subscription->id}/cancel")
            ->assertOk()
            ->assertJsonPath('subscription.status', 'cancelled');

        $this->assertTrue($user->fresh()->hasActiveSubscription());

        $this->travel(11)->days();
        $this->artisan('subscriptions:expire')->assertSuccessful();

        $this->assertSame('expired', $subscription->fresh()->status);
        $this->assertFalse($user->fresh()->hasActiveSubscription());
    }

    public function test_renewing_the_same_plan_extends_from_the_existing_period_end(): void
    {
        $user = User::factory()->create();
        $plan = Plan::factory()->create();
        $subscription = Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $plan->id,
            'status' => 'active',
            'currency' => 'XAF',
            'amount' => 3000,
            'current_period_end' => now()->addDays(5),
        ]);

        Sanctum::actingAs($user);

        $reference = $this->postJson('/api/subscriptions/checkout', [
            'plan_id' => $plan->id,
            'currency' => 'XAF',
            'method' => 'card',
        ])->assertCreated()->json('payment.reference');

        $this->postJson("/api/payments/{$reference}/confirm")->assertOk();

        $end = $subscription->fresh()->current_period_end;

        $this->assertTrue(
            $end->greaterThan(now()->addDays(34)) && $end->lessThan(now()->addDays(36)),
            'The renewed period should extend 30 days from the existing period end.'
        );
    }

    public function test_reading_requires_an_active_subscription(): void
    {
        $book = Book::factory()->create(['preview_chapters' => 1]);
        BookChapter::create([
            'book_id' => $book->id,
            'position' => 1,
            'title' => 'One',
            'content' => str_repeat('The first chapter. ', 20),
            'word_count' => 60,
        ]);
        BookChapter::create([
            'book_id' => $book->id,
            'position' => 2,
            'title' => 'Two',
            'content' => 'Secret ending.',
            'word_count' => 2,
        ]);

        $this->getJson("/api/books/{$book->slug}/read")->assertUnauthorized();

        $reader = User::factory()->create();
        Sanctum::actingAs($reader);

        $this->getJson("/api/books/{$book->slug}/read")
            ->assertForbidden()
            ->assertJsonPath('code', 'subscription_required');

        $subscriber = User::factory()->create();
        $plan = Plan::factory()->create();
        Subscription::create([
            'user_id' => $subscriber->id,
            'plan_id' => $plan->id,
            'status' => 'active',
            'currency' => 'XAF',
            'amount' => 3000,
            'current_period_end' => now()->addDays(10),
        ]);
        Sanctum::actingAs($subscriber);

        $response = $this->getJson("/api/books/{$book->slug}/read")->assertOk();

        $this->assertCount(2, $response->json('chapters'));
        $this->assertStringContainsString($subscriber->email, $response->json('watermark'));
        $this->assertArrayNotHasKey('file_path', $response->json('book'));
    }

    public function test_public_preview_only_returns_the_preview_chapters(): void
    {
        $book = Book::factory()->create(['preview_chapters' => 1]);

        foreach ([1, 2, 3] as $position) {
            BookChapter::create([
                'book_id' => $book->id,
                'position' => $position,
                'title' => 'Chapter '.$position,
                'content' => 'Content for chapter '.$position,
                'word_count' => 4,
            ]);
        }

        $response = $this->getJson("/api/books/{$book->slug}/preview")
            ->assertOk()
            ->assertJsonPath('preview_limit', 1)
            ->assertJsonPath('total_chapters', 3);

        $this->assertCount(1, $response->json('chapters'));
        $this->assertSame(1, $response->json('chapters.0.position'));
    }
}
