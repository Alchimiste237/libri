<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $subscription = $this->whenLoaded('subscriptions', fn () => $this->subscriptions->first());

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'role' => $this->role,
            'locale' => $this->locale,
            'status' => $this->status,
            'created_at' => $this->created_at?->toIso8601String(),
            'author_profile' => $this->whenLoaded('authorProfile', fn () => $this->authorProfile ? [
                'pen_name' => $this->authorProfile->pen_name,
                'bio' => $this->authorProfile->bio,
                'payout_method' => $this->authorProfile->payout_method,
                'payout_provider' => $this->authorProfile->payout_provider,
                'payout_account_name' => $this->authorProfile->payout_account_name,
                'payout_account_number' => $this->authorProfile->payout_account_number,
                'payout_currency' => $this->authorProfile->payout_currency,
            ] : null),
            'has_active_subscription' => $this->relationLoaded('subscriptions')
                ? $this->subscriptions->contains(fn ($s) => in_array($s->status, ['active', 'cancelled'], true)
                    && $s->current_period_end?->isFuture())
                : null,
            'active_subscription' => $subscription ? new SubscriptionResource($subscription) : null,
        ];
    }
}
