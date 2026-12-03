<?php

namespace Database\Factories;

use App\Models\Plan;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Plan>
 */
class PlanFactory extends Factory
{
    protected $model = Plan::class;

    public function definition(): array
    {
        return [
            'code' => 'monthly-'.fake()->unique()->numberBetween(100, 999),
            'name_en' => 'Monthly access',
            'name_fr' => 'Accès mensuel',
            'interval' => 'month',
            'interval_days' => 30,
            'price_xaf' => 3000,
            'price_usd' => 4.99,
            'price_eur' => 4.59,
            'is_active' => true,
            'sort_order' => 0,
        ];
    }
}
