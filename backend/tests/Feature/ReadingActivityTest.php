<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\BookChapter;
use App\Models\Plan;
use App\Models\ReadingActivity;
use App\Models\Subscription;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReadingActivityTest extends TestCase
{
    use RefreshDatabase;

    private function subscriber(): User
    {
        $user = User::factory()->create();
        $plan = Plan::factory()->create();

        Subscription::create([
            'user_id' => $user->id,
            'plan_id' => $plan->id,
            'status' => 'active',
            'currency' => 'XAF',
            'amount' => 3000,
            'current_period_end' => now()->addDays(10),
        ]);

        return $user;
    }

    public function test_qualified_reading_is_recorded_for_subscribers(): void
    {
        $book = Book::factory()->create();
        Sanctum::actingAs($this->subscriber());

        $response = $this->postJson('/api/reading/heartbeat', [
            'book_slug' => $book->slug,
            'seconds' => 60,
            'percent' => 12.5,
        ])->assertOk();

        $response->assertJsonPath('qualified_seconds', 60)
            ->assertJsonPath('reason', null);

        $this->assertSame(60, (int) $response->json('daily_seconds'));
        $this->assertDatabaseHas('reading_activities', [
            'book_id' => $book->id,
            'author_id' => $book->author_id,
            'seconds' => 60,
        ]);
    }

    public function test_reading_without_a_subscription_never_generates_earnings(): void
    {
        $book = Book::factory()->create();
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/reading/heartbeat', [
            'book_slug' => $book->slug,
            'seconds' => 120,
        ])->assertOk()
            ->assertJsonPath('qualified_seconds', 0)
            ->assertJsonPath('reason', 'no_active_subscription');

        $this->assertSame(0, ReadingActivity::count());
    }

    public function test_a_single_heartbeat_cannot_claim_more_than_the_cap(): void
    {
        $book = Book::factory()->create();
        Sanctum::actingAs($this->subscriber());

        $this->postJson('/api/reading/heartbeat', [
            'book_slug' => $book->slug,
            'seconds' => 3000,
        ])->assertOk()
            ->assertJsonPath('qualified_seconds', 120)
            ->assertJsonPath('reason', 'heartbeat_too_long');
    }

    public function test_daily_reading_cap_is_enforced(): void
    {
        config(['platform.reading.daily_cap_seconds' => 100]);

        $book = Book::factory()->create();
        Sanctum::actingAs($this->subscriber());

        $this->postJson('/api/reading/heartbeat', [
            'book_slug' => $book->slug,
            'seconds' => 120,
        ])->assertJsonPath('qualified_seconds', 100)
            ->assertJsonPath('reason', 'daily_cap_reached');

        $this->postJson('/api/reading/heartbeat', [
            'book_slug' => $book->slug,
            'seconds' => 60,
        ])->assertJsonPath('qualified_seconds', 0)
            ->assertJsonPath('daily_seconds', 100);

        $this->assertSame(100, (int) ReadingActivity::sum('seconds'));
    }

    public function test_progress_and_bookmarks_are_saved(): void
    {
        $book = Book::factory()->create();
        $chapter = BookChapter::create([
            'book_id' => $book->id,
            'position' => 1,
            'title' => 'Start',
            'content' => 'Text',
            'word_count' => 1,
        ]);

        $reader = $this->subscriber();
        Sanctum::actingAs($reader);

        $this->postJson('/api/reading/heartbeat', [
            'book_slug' => $book->slug,
            'chapter_id' => $chapter->id,
            'seconds' => 60,
            'percent' => 42,
        ])->assertOk();

        $this->assertDatabaseHas('reading_progress', [
            'user_id' => $reader->id,
            'book_id' => $book->id,
            'chapter_id' => $chapter->id,
        ]);

        $bookmarkId = $this->postJson("/api/books/{$book->slug}/bookmarks", [
            'chapter_id' => $chapter->id,
            'label' => 'Where the letter arrives',
            'percent' => 42,
        ])->assertCreated()->json('data.id');

        $this->assertDatabaseHas('bookmarks', ['id' => $bookmarkId, 'user_id' => $reader->id]);

        $this->deleteJson("/api/bookmarks/{$bookmarkId}")->assertOk();
        $this->assertDatabaseMissing('bookmarks', ['id' => $bookmarkId]);
    }
}
