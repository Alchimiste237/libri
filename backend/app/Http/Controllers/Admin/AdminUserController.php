<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminUserController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', 'in:reader,author,admin'],
            'status' => ['nullable', 'in:active,suspended'],
        ]);

        $users = User::query()
            ->with(['authorProfile', 'subscriptions.plan'])
            ->withCount('books')
            ->when($filters['q'] ?? null, function ($query, $term) {
                $query->where(fn ($q) => $q->where('name', 'like', "%{$term}%")->orWhere('email', 'like', "%{$term}%"));
            })
            ->when($filters['role'] ?? null, fn ($q, $role) => $q->where('role', $role))
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->latest()
            ->paginate(20);

        return UserResource::collection($users);
    }

    public function update(Request $request, User $user)
    {
        $data = $request->validate([
            'role' => ['sometimes', Rule::in(['reader', 'author', 'admin'])],
            'status' => ['sometimes', Rule::in(['active', 'suspended'])],
        ]);

        if ($user->id === $request->user()->id) {
            abort(422, 'You cannot change your own role or status.');
        }

        $user->update($data);

        if (($data['status'] ?? null) === 'suspended') {
            $user->tokens()->delete();
        }

        if (($data['role'] ?? null) === 'author' && ! $user->authorProfile) {
            $user->authorProfile()->create(['pen_name' => $user->name, 'payout_currency' => 'XAF']);
        }

        return new UserResource($user->fresh()->load('authorProfile', 'subscriptions.plan'));
    }
}
