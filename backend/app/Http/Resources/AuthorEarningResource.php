<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AuthorEarningResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'period' => $this->period,
            'qualified_seconds' => (int) $this->qualified_seconds,
            'share_percent' => (float) $this->share_percent,
            'pool_amount_xaf' => (float) $this->pool_amount_xaf,
            'amount_xaf' => (float) $this->amount_xaf,
            'status' => $this->status,
            'payout_id' => $this->payout_id,
            'author' => $this->whenLoaded('author', fn () => [
                'id' => $this->author->id,
                'name' => $this->author->name,
                'email' => $this->author->email,
            ]),
        ];
    }
}
