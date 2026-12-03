<?php

namespace Database\Seeders;

use App\Models\User;

class AuthorProfileSeeder
{
    public static function create(User $user, array $attributes): void
    {
        $user->authorProfile()->create(array_merge([
            'pen_name' => $user->name,
            'payout_currency' => 'XAF',
        ], $attributes));
    }
}
