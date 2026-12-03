<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('revenue_pools', function (Blueprint $table) {
            $table->id();
            $table->string('period', 7)->unique(); // YYYY-MM
            $table->decimal('gross_amount_xaf', 14, 2)->default(0);
            $table->decimal('fees_amount_xaf', 14, 2)->default(0);
            $table->decimal('eligible_amount_xaf', 14, 2)->default(0);
            $table->decimal('author_pool_xaf', 14, 2)->default(0);
            $table->unsignedBigInteger('qualified_seconds')->default(0);
            $table->string('status', 20)->default('calculated');
            $table->timestamp('calculated_at')->nullable();
            $table->timestamps();
        });

        Schema::create('author_earnings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('author_id')->constrained('users')->cascadeOnDelete();
            $table->string('period', 7);
            $table->unsignedBigInteger('qualified_seconds')->default(0);
            $table->decimal('share_percent', 8, 4)->default(0);
            $table->decimal('pool_amount_xaf', 14, 2)->default(0);
            $table->decimal('amount_xaf', 14, 2)->default(0);
            $table->string('status', 20)->default('accrued'); // accrued, paid
            $table->timestamps();

            $table->unique(['author_id', 'period']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('author_earnings');
        Schema::dropIfExists('revenue_pools');
    }
};
