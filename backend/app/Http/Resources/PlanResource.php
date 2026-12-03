<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class PlanResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->localizedName(),
            'name_en' => $this->name_en,
            'name_fr' => $this->name_fr,
            'interval' => $this->interval,
            'interval_days' => $this->interval_days,
            'prices' => [
                'XAF' => (float) $this->price_xaf,
                'USD' => (float) $this->price_usd,
                'EUR' => (float) $this->price_eur,
            ],
            'is_active' => $this->is_active,
        ];
    }
}
