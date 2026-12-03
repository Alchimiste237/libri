<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('plans', function (Blueprint $table) {
            $table->id();
            $table->string('code', 30)->unique(); // monthly, yearly
            $table->string('name_en');
            $table->string('name_fr');
            $table->string('interval', 10)->default('month'); // month, year
            $table->unsignedInteger('interval_days')->default(30);
            $table->decimal('price_xaf', 12, 2)->default(0);
            $table->decimal('price_usd', 12, 2)->default(0);
            $table->decimal('price_eur', 12, 2)->default(0);
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('subscriptions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('plan_id')->constrained();
            $table->string('status', 20)->default('pending'); // pending, active, cancelled, expired, past_due
            $table->string('currency', 3)->default('XAF');
            $table->decimal('amount', 12, 2);
            $table->string('payment_provider', 40)->nullable();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('current_period_start')->nullable();
            $table->timestamp('current_period_end')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->boolean('auto_renew')->default(true);
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index(['status', 'current_period_end']);
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 40)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('subscription_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('plan_id')->nullable()->constrained()->nullOnDelete();
            $table->decimal('amount', 12, 2);
            $table->string('currency', 3)->default('XAF');
            $table->decimal('fee_amount', 12, 2)->default(0);
            $table->decimal('net_amount_xaf', 12, 2)->default(0);
            $table->string('provider', 40)->default('sandbox');
            $table->string('provider_reference')->nullable();
            $table->string('method', 20)->default('mobile_money'); // mobile_money, card
            $table->string('phone', 30)->nullable();
            $table->string('status', 20)->default('pending'); // pending, processing, succeeded, failed, refunded
            $table->json('meta')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index(['status', 'paid_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
        Schema::dropIfExists('subscriptions');
        Schema::dropIfExists('plans');
    }
};
