<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

/**
 * Creates (or resets the password of) the first production administrator.
 * Demo seed data never runs in production, so this is the only way to get
 * an admin account on a live deployment.
 */
class CreateAdmin extends Command
{
    protected $signature = 'libri:create-admin
                            {--email= : Administrator email address}
                            {--password= : Administrator password (min 12 chars; prompted if omitted)}
                            {--name=Admin}';

    protected $description = 'Create the first production administrator account';

    public function handle(): int
    {
        $email = strtolower((string) ($this->option('email') ?: $this->ask('Admin email')));
        $name = (string) $this->option('name');
        $password = (string) $this->option('password');

        if ($password === '') {
            $password = (string) $this->secret('Admin password (min 12 chars)');
        }

        Validator::make(
            ['email' => $email, 'password' => $password],
            ['email' => ['required', 'email', 'max:190'], 'password' => ['required', 'string', 'min:12']],
        )->validate();

        $existing = User::where('email', $email)->first();

        if ($existing) {
            if ($existing->role !== User::ROLE_ADMIN) {
                $existing->update(['role' => User::ROLE_ADMIN, 'status' => 'active']);
                $this->info("Existing user {$email} promoted to admin.");
            } else {
                $existing->update(['password' => Hash::make($password), 'status' => 'active']);
                $this->info("Password updated for admin {$email}.");
            }

            return self::SUCCESS;
        }

        User::create([
            'name' => $name,
            'email' => $email,
            'password' => Hash::make($password),
            'role' => User::ROLE_ADMIN,
            'status' => 'active',
            'locale' => 'en',
            'email_verified_at' => now(),
        ]);

        $this->info("Administrator {$email} created.");

        return self::SUCCESS;
    }
}
