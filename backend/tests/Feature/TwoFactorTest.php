<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use PragmaRX\Google2FA\Google2FA;
use Tests\TestCase;

class TwoFactorTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_login_requires_two_factor_setup_before_access(): void
    {
        $admin = User::factory()->admin()->create(['password' => 'secret1234']);

        $response = $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'secret1234',
        ]);

        $response->assertStatus(202)
            ->assertJsonPath('code', 'two_factor_setup_required')
            ->assertJsonStructure(['setup_token']);

        $this->assertNull($admin->fresh()->two_factor_confirmed_at);
    }

    public function test_admin_can_complete_two_factor_setup_and_login(): void
    {
        $admin = User::factory()->admin()->create(['password' => 'secret1234']);
        $google2fa = new Google2FA;

        $login = $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'secret1234',
        ])->assertStatus(202);

        $setupToken = $login->json('setup_token');

        $setup = $this->postJson('/api/auth/two-factor/setup', [
            'setup_token' => $setupToken,
        ])->assertOk()
            ->assertJsonStructure(['secret', 'otpauth_url']);

        $secret = $setup->json('secret');
        $code = $google2fa->getCurrentOtp($secret);

        $confirm = $this->postJson('/api/auth/two-factor/confirm', [
            'setup_token' => $setupToken,
            'code' => $code,
        ])->assertOk()
            ->assertJsonStructure(['user', 'token', 'recovery_codes']);

        $this->assertCount(8, $confirm->json('recovery_codes'));
        $this->assertNotNull($admin->fresh()->two_factor_confirmed_at);

        $challenge = $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'secret1234',
        ])->assertStatus(202)
            ->assertJsonPath('code', 'two_factor_challenge_required');

        $nextCode = $google2fa->getCurrentOtp($secret);

        $this->postJson('/api/auth/two-factor/challenge', [
            'challenge_token' => $challenge->json('challenge_token'),
            'code' => $nextCode,
        ])->assertOk()->assertJsonStructure(['user', 'token']);
    }

    public function test_admin_challenge_rejects_invalid_codes(): void
    {
        $admin = User::factory()->admin()->create();
        $google2fa = new Google2FA;
        $secret = $google2fa->generateSecretKey();

        $admin->forceFill([
            'two_factor_secret' => $secret,
            'two_factor_confirmed_at' => now(),
        ])->save();

        $login = $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
        ])->assertStatus(202);

        $this->postJson('/api/auth/two-factor/challenge', [
            'challenge_token' => $login->json('challenge_token'),
            'code' => '000000',
        ])->assertStatus(422);
    }

    public function test_recovery_code_can_complete_challenge_once(): void
    {
        $admin = User::factory()->admin()->create();
        $google2fa = new Google2FA;
        $secret = $google2fa->generateSecretKey();

        $admin->forceFill([
            'two_factor_secret' => $secret,
            'two_factor_confirmed_at' => now(),
        ])->save();
        $codes = $admin->generateTwoFactorRecoveryCodes();
        $recovery = $codes[0];

        $login = $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
        ])->assertStatus(202);

        $this->postJson('/api/auth/two-factor/challenge', [
            'challenge_token' => $login->json('challenge_token'),
            'code' => $recovery,
        ])->assertOk();

        $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
        ])->assertStatus(202);

        // Same recovery code must not work twice.
        $again = $this->postJson('/api/auth/login', [
            'email' => $admin->email,
            'password' => 'password',
        ])->assertStatus(202);

        $this->postJson('/api/auth/two-factor/challenge', [
            'challenge_token' => $again->json('challenge_token'),
            'code' => $recovery,
        ])->assertStatus(422);
    }

    public function test_non_admin_login_is_not_blocked_by_two_factor(): void
    {
        $reader = User::factory()->create(['password' => 'secret1234']);

        $this->postJson('/api/auth/login', [
            'email' => $reader->email,
            'password' => 'secret1234',
        ])->assertOk()->assertJsonStructure(['token', 'user']);
    }

    public function test_admin_can_disable_two_factor_with_password(): void
    {
        $admin = User::factory()->admin()->create(['password' => 'secret1234']);
        $admin->forceFill([
            'two_factor_secret' => 'ENCRYPTED-SECRET',
            'two_factor_confirmed_at' => now(),
        ])->save();
        $admin->generateTwoFactorRecoveryCodes();

        Sanctum::actingAs($admin);

        $this->postJson('/api/auth/two-factor/disable', [
            'password' => 'wrong-password',
        ])->assertStatus(422);

        $this->postJson('/api/auth/two-factor/disable', [
            'password' => 'secret1234',
        ])->assertOk();

        $admin->refresh();
        $this->assertNull($admin->two_factor_secret);
        $this->assertNull($admin->two_factor_confirmed_at);
        $this->assertNull($admin->two_factor_recovery_codes);
    }

    public function test_invalid_two_factor_tokens_are_rejected(): void
    {
        $this->postJson('/api/auth/two-factor/setup', [
            'setup_token' => 'bogus',
        ])->assertStatus(422)->assertJsonPath('code', 'invalid_two_factor_token');
    }
}
