<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Plan extends Model
{
    use HasFactory;

    public const SUPPORTED_CURRENCIES = ['XAF', 'USD', 'EUR'];

    protected $fillable = [
        'code',
        'name_en',
        'name_fr',
        'interval',
        'interval_days',
        'price_xaf',
        'price_usd',
        'price_eur',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'price_xaf' => 'decimal:2',
            'price_usd' => 'decimal:2',
            'price_eur' => 'decimal:2',
        ];
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function priceFor(string $currency): float
    {
        return (float) match (strtoupper($currency)) {
            'USD' => $this->price_usd,
            'EUR' => $this->price_eur,
            default => $this->price_xaf,
        };
    }

    public function localizedName(?string $locale = null): string
    {
        $locale = $locale ?: app()->getLocale();

        return $locale === 'fr' ? $this->name_fr : $this->name_en;
    }
}
