<?php

namespace App\Http\Controllers\Author;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class AuthorProfileController extends Controller
{
    public function show(Request $request)
    {
        $profile = $request->user()->authorProfile()->firstOrCreate(
            ['user_id' => $request->user()->id],
            ['pen_name' => $request->user()->name, 'payout_currency' => 'XAF']
        );

        return response()->json(['profile' => $profile]);
    }

    public function update(Request $request)
    {
        $profile = $request->user()->authorProfile()->firstOrCreate(
            ['user_id' => $request->user()->id],
            ['pen_name' => $request->user()->name, 'payout_currency' => 'XAF']
        );

        $data = $request->validate([
            'pen_name' => ['sometimes', 'nullable', 'string', 'max:120'],
            'bio' => ['sometimes', 'nullable', 'string', 'max:3000'],
            'payout_method' => ['sometimes', 'nullable', 'in:mobile_money,bank'],
            'payout_provider' => ['sometimes', 'nullable', 'string', 'max:120'],
            'payout_account_name' => ['sometimes', 'nullable', 'string', 'max:190'],
            'payout_account_number' => ['sometimes', 'nullable', 'string', 'max:60'],
            'payout_currency' => ['sometimes', 'in:XAF,USD,EUR'],
        ]);

        $profile->update($data);

        return response()->json(['profile' => $profile->fresh()]);
    }
}
