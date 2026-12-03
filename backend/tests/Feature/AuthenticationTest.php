<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_reader_can_register_and_receives_a_token(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'New Reader',
            'email' => 'new@example.com',
            'password' => 'secret1234',
            'password_confirmation' => 'secret1234',
            'role' => 'reader',
            'locale' => 'fr',
        ]);

        $response->assertCreated()
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role', 'locale']])
            ->assertJsonPath('user.role', 'reader')
            ->assertJsonPath('user.locale', 'fr');

        $this->assertDatabaseHas('users', ['email' => 'new@example.com', 'role' => 'reader']);
    }

    public function test_author_registration_creates_an_author_profile(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'New Author',
            'email' => 'author@example.com',
            'password' => 'secret1234',
            'password_confirmation' => 'secret1234',
            'role' => 'author',
        ])->assertCreated();

        $author = User::where('email', 'author@example.com')->firstOrFail();

        $this->assertSame('author', $author->role);
        $this->assertDatabaseHas('author_profiles', ['user_id' => $author->id]);
    }

    public function test_public_registration_cannot_create_admins(): void
    {
        $this->postJson('/api/auth/register', [
            'name' => 'Sneaky',
            'email' => 'sneaky@example.com',
            'password' => 'secret1234',
            'password_confirmation' => 'secret1234',
            'role' => 'admin',
        ])->assertStatus(422);
    }

    public function test_suspended_users_cannot_log_in(): void
    {
        $user = User::factory()->suspended()->create(['password' => 'secret1234']);

        $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'secret1234',
        ])->assertStatus(422);
    }

    public function test_login_returns_a_token(): void
    {
        $user = User::factory()->create(['password' => 'secret1234']);

        $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'secret1234',
        ])->assertOk()->assertJsonStructure(['token', 'user']);
    }

    public function test_readers_cannot_reach_admin_routes(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->getJson('/api/admin/dashboard')->assertForbidden();
    }

    public function test_authors_cannot_reach_other_authors_books(): void
    {
        $authorA = User::factory()->author()->create();
        $authorB = User::factory()->author()->create();
        $book = Book::factory()->create(['author_id' => $authorA->id]);

        Sanctum::actingAs($authorB);

        $this->postJson("/api/author/books/{$book->slug}/submit")->assertForbidden();
    }
}
