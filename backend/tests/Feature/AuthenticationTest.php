<?php

namespace Tests\Feature;

use App\Models\Book;
use App\Models\User;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_reader_can_register_but_must_verify_email_before_login(): void
    {
        Notification::fake();

        $response = $this->postJson('/api/auth/register', [
            'name' => 'New Reader',
            'email' => 'new@example.com',
            'password' => 'secret1234',
            'password_confirmation' => 'secret1234',
            'role' => 'reader',
            'locale' => 'fr',
        ]);

        $response->assertCreated()
            ->assertJsonStructure(['message', 'email'])
            ->assertJsonPath('email', 'new@example.com');

        $this->assertDatabaseHas('users', ['email' => 'new@example.com', 'role' => 'reader', 'email_verified_at' => null]);

        Notification::assertSentTo(
            User::where('email', 'new@example.com')->firstOrFail(),
            VerifyEmail::class
        );

        $this->postJson('/api/auth/login', [
            'email' => 'new@example.com',
            'password' => 'secret1234',
        ])->assertStatus(403)->assertJsonPath('code', 'email_not_verified');
    }

    public function test_author_registration_creates_an_author_profile(): void
    {
        Notification::fake();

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
        $this->assertNull($author->email_verified_at);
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

    public function test_unverified_users_cannot_log_in(): void
    {
        $user = User::factory()->unverified()->create(['password' => 'secret1234']);

        $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'secret1234',
        ])->assertStatus(403)
            ->assertJsonPath('code', 'email_not_verified')
            ->assertJsonPath('email', $user->email);
    }

    public function test_verified_users_can_log_in(): void
    {
        $user = User::factory()->create(['password' => 'secret1234']);

        $this->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'secret1234',
        ])->assertOk()->assertJsonStructure(['token', 'user']);
    }

    public function test_a_signed_verification_link_marks_the_email_as_verified(): void
    {
        $user = User::factory()->unverified()->create();

        $url = URL()->temporarySignedRoute('verification.verify', now()->addMinutes(60), [
            'id' => $user->id,
            'hash' => sha1($user->email),
        ]);

        $this->get($url)->assertRedirect(
            rtrim(config('platform.frontend_url'), '/').'/verify-email?status=success'
        );

        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_an_invalid_verification_signature_redirects_as_invalid(): void
    {
        $user = User::factory()->unverified()->create();

        $this->get('/api/auth/verify-email?id='.$user->id.'&hash='.sha1($user->email).'&signature=bogus')
            ->assertRedirect(
                rtrim(config('platform.frontend_url'), '/').'/verify-email?status=invalid'
            );

        $this->assertNull($user->fresh()->email_verified_at);
    }

    public function test_resending_verification_is_allowed_and_does_not_leak_account_state(): void
    {
        Notification::fake();
        $user = User::factory()->unverified()->create();

        $this->postJson('/api/auth/email/resend', ['email' => $user->email])
            ->assertOk()
            ->assertJsonStructure(['message']);

        Notification::assertSentTo($user, VerifyEmail::class);

        $this->postJson('/api/auth/email/resend', ['email' => 'nobody@example.com'])
            ->assertOk()
            ->assertJsonStructure(['message']);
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
