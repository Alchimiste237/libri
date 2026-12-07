<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Contracts\Auth\PasswordBroker;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'role' => ['nullable', Rule::in([User::ROLE_READER, User::ROLE_AUTHOR])],
            'locale' => ['nullable', Rule::in(['en', 'fr'])],
        ]);

        $user = User::create([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'password' => $data['password'],
            'role' => $data['role'] ?? User::ROLE_READER,
            'locale' => $data['locale'] ?? 'en',
            'status' => 'active',
        ]);

        if ($user->isAuthor()) {
            $user->authorProfile()->create([
                'pen_name' => $user->name,
                'payout_currency' => 'XAF',
            ]);
        }

        $user->sendEmailVerificationNotification();

        return response()->json([
            'message' => 'Verification link sent. Check your email to activate your account.',
            'email' => $user->email,
        ], 201);
    }

    public function login(Request $request)
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', strtolower($data['email']))->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'These credentials do not match our records.']);
        }

        if (! $user->isActive()) {
            throw ValidationException::withMessages(['email' => 'This account has been suspended. Contact support.']);
        }

        if (! $user->hasVerifiedEmail()) {
            return response()->json([
                'message' => 'Please verify your email address before signing in.',
                'code' => 'email_not_verified',
                'email' => $user->email,
            ], 403);
        }

        if ($user->isAdmin()) {
            if (! $user->hasConfirmedTwoFactor()) {
                return response()->json([
                    'message' => 'Administrator accounts must enable two-factor authentication.',
                    'code' => 'two_factor_setup_required',
                    'setup_token' => TwoFactorController::issueToken($user, 'setup'),
                ], 202);
            }

            return response()->json([
                'message' => 'Enter your two-factor authentication code.',
                'code' => 'two_factor_challenge_required',
                'challenge_token' => TwoFactorController::issueToken($user, 'challenge'),
            ], 202);
        }

        // Session cookie for the SPA when stateful; bearer token otherwise.
        if ($request->hasSession()) {
            $request->session()->migrate(true);
            Auth::login($user);
        }

        $user->tokens()->where('name', 'web')->where('created_at', '<', now()->subDays(30))->delete();
        $token = $user->createToken('web')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => new UserResource($user->load('authorProfile', 'subscriptions.plan')),
        ]);
    }

    public function verifyEmail(Request $request)
    {
        $frontend = rtrim(config('platform.frontend_url'), '/');

        if (! $request->hasValidSignature()) {
            return redirect($frontend.'/verify-email?status=invalid');
        }

        $user = User::find($request->query('id'));

        if (! $user || ! hash_equals(sha1($user->getEmailForVerification()), (string) $request->query('hash'))) {
            return redirect($frontend.'/verify-email?status=invalid');
        }

        if (! $user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
        }

        return redirect($frontend.'/verify-email?status=success');
    }

    public function resendVerification(Request $request)
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::where('email', strtolower($data['email']))
            ->whereNull('email_verified_at')
            ->first();

        if ($user) {
            $user->sendEmailVerificationNotification();
        }

        return response()->json([
            'message' => 'If that address is unverified, a new verification link has been sent.',
        ]);
    }

    public function forgotPassword(Request $request)
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $user = User::where('email', strtolower($data['email']))->first();

        if ($user) {
            Password::broker()->sendResetLink(['email' => $user->email]);
        }

        return response()->json([
            'message' => 'If that address exists, a password reset link has been sent.',
        ]);
    }

    public function resetPassword(Request $request)
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $status = Password::broker()->reset(
            [
                'email' => strtolower($data['email']),
                'password' => $data['password'],
                'password_confirmation' => (string) $request->input('password_confirmation'),
                'token' => $data['token'],
            ],
            function (User $user, string $password): void {
                $user->forceFill(['password' => $password])->save();
                $user->tokens()->delete();
            }
        );

        if ($status !== PasswordBroker::PASSWORD_RESET) {
            return response()->json([
                'message' => 'This password reset link is invalid or has expired.',
                'code' => 'invalid_reset_token',
            ], 422);
        }

        return response()->json([
            'message' => 'Password has been reset. You can sign in now.',
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()?->currentAccessToken()?->delete();

        if ($request->hasSession()) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(['message' => 'Signed out.']);
    }

    public function me(Request $request)
    {
        $user = $request->user()->load('authorProfile', 'subscriptions.plan');

        return new UserResource($user);
    }

    public function updateProfile(Request $request)
    {
        $user = $request->user();

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'locale' => ['sometimes', Rule::in(['en', 'fr'])],
            'email' => ['sometimes', 'email', 'max:190', Rule::unique('users', 'email')->ignore($user->id)],
        ]);

        if (isset($data['email'])) {
            $data['email'] = strtolower($data['email']);
        }

        $user->update($data);

        return new UserResource($user->fresh()->load('authorProfile', 'subscriptions.plan'));
    }

    public function updatePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        if (! Hash::check($data['current_password'], $request->user()->password)) {
            throw ValidationException::withMessages(['current_password' => 'The current password is incorrect.']);
        }

        $request->user()->update(['password' => $data['password']]);

        return response()->json(['message' => 'Password updated.']);
    }
}
