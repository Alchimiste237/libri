<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use PragmaRX\Google2FA\Google2FA;

class TwoFactorController extends Controller
{
    private const TOKEN_TTL_MINUTES = 15;

    public function setup(Request $request): JsonResponse
    {
        $user = $this->resolveTokenUser($request, 'setup');

        if ($user->hasConfirmedTwoFactor()) {
            return response()->json([
                'message' => 'Two-factor authentication is already enabled.',
                'code' => 'two_factor_already_enabled',
            ], 422);
        }

        $google2fa = new Google2FA;
        $secret = $google2fa->generateSecretKey();

        $user->forceFill([
            'two_factor_secret' => $secret,
            'two_factor_confirmed_at' => null,
            'two_factor_recovery_codes' => null,
        ])->save();

        return response()->json([
            'secret' => $secret,
            'otpauth_url' => $google2fa->getQRCodeUrl('Libri Admin', $user->email, $secret),
        ]);
    }

    public function confirm(Request $request): JsonResponse
    {
        $data = $request->validate([
            'setup_token' => ['required', 'string'],
            'code' => ['required', 'string', 'size:6'],
        ]);

        $user = $this->resolveTokenUser($request, 'setup', $data['setup_token']);

        if (! $user->two_factor_secret) {
            throw ValidationException::withMessages([
                'code' => 'Start two-factor setup before confirming a code.',
            ]);
        }

        if (! $this->verifyTotp($user->two_factor_secret, $data['code'])) {
            throw ValidationException::withMessages([
                'code' => 'That authentication code is not valid.',
            ]);
        }

        $user->forceFill(['two_factor_confirmed_at' => now()])->save();
        $recoveryCodes = $user->generateTwoFactorRecoveryCodes();

        $auth = $this->establishSession($request, $user);

        return response()->json([
            'message' => 'Two-factor authentication is enabled.',
            'user' => new UserResource($user->load('authorProfile', 'subscriptions.plan')),
            'token' => $auth['token'],
            'recovery_codes' => $recoveryCodes,
        ]);
    }

    public function challenge(Request $request): JsonResponse
    {
        $data = $request->validate([
            'challenge_token' => ['required', 'string'],
            'code' => ['required', 'string'],
        ]);

        $user = $this->resolveTokenUser($request, 'challenge', $data['challenge_token']);

        if (! $user->hasConfirmedTwoFactor()) {
            throw ValidationException::withMessages([
                'code' => 'Two-factor authentication is not enabled for this account.',
            ]);
        }

        $code = strtolower(trim($data['code']));
        $verified = false;

        if (preg_match('/^\d{6}$/', $code)) {
            $verified = $this->verifyTotp((string) $user->two_factor_secret, $code);
        } elseif (str_contains($code, '-')) {
            $verified = $user->replaceUsedTwoFactorRecoveryCode($code);
        }

        if (! $verified) {
            throw ValidationException::withMessages([
                'code' => 'That authentication code is not valid.',
            ]);
        }

        $auth = $this->establishSession($request, $user);

        return response()->json([
            'user' => new UserResource($user->load('authorProfile', 'subscriptions.plan')),
            'token' => $auth['token'],
        ]);
    }

    public function disable(Request $request): JsonResponse
    {
        $data = $request->validate([
            'password' => ['required', 'string'],
        ]);

        $user = $request->user();

        if (! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'password' => 'The password is incorrect.',
            ]);
        }

        $user->forceFill([
            'two_factor_secret' => null,
            'two_factor_confirmed_at' => null,
            'two_factor_recovery_codes' => null,
        ])->save();

        return response()->json([
            'message' => 'Two-factor authentication disabled.',
        ]);
    }

    private function verifyTotp(string $secret, string $code): bool
    {
        try {
            return (bool) (new Google2FA)->verifyKey($secret, $code);
        } catch (\Throwable) {
            return false;
        }
    }

    private function resolveTokenUser(Request $request, string $purpose, ?string $token = null): User
    {
        $token ??= (string) $request->input($purpose.'_token');

        try {
            $payload = json_decode(Crypt::decryptString($token), true);
        } catch (DecryptException) {
            $payload = null;
        }

        $invalid = ! is_array($payload)
            || ($payload['purpose'] ?? null) !== $purpose
            || ($payload['exp'] ?? 0) < now()->getTimestamp();

        $user = $invalid ? null : User::find($payload['user_id'] ?? null);

        if (! $user) {
            throw new HttpResponseException(response()->json([
                'message' => 'This two-factor request is invalid or has expired.',
                'code' => 'invalid_two_factor_token',
            ], 422));
        }

        return $user;
    }

    /**
     * @return array{token: string|null}
     */
    private function establishSession(Request $request, User $user): array
    {
        if ($request->hasSession()) {
            $request->session()->migrate(true);
            Auth::login($user);
        }

        $user->tokens()->where('name', 'web')->where('created_at', '<', now()->subDays(30))->delete();
        $token = $user->createToken('web')->plainTextToken;

        return ['token' => $token];
    }

    public static function issueToken(User $user, string $purpose): string
    {
        return Crypt::encryptString(json_encode([
            'purpose' => $purpose,
            'user_id' => $user->id,
            'exp' => now()->addMinutes(self::TOKEN_TTL_MINUTES)->getTimestamp(),
        ]));
    }
}
