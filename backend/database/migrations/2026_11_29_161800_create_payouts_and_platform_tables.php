<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payouts', function (Blueprint $table) {
            $table->id();
            $table->string('reference', 40)->unique();
            $table->foreignId('author_id')->constrained('users')->cascadeOnDelete();
            $table->string('period', 7);
            $table->decimal('amount_xaf', 14, 2)->default(0);
            $table->string('currency', 3)->default('XAF');
            $table->string('status', 20)->default('pending'); // pending, processing, paid, failed
            $table->string('method', 30)->nullable();
            $table->string('provider')->nullable();
            $table->string('destination')->nullable();
            $table->text('notes')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->index(['author_id', 'status']);
            $table->unique(['author_id', 'period']);
        });

        Schema::table('author_earnings', function (Blueprint $table) {
            $table->unsignedBigInteger('payout_id')->nullable()->index()->after('status');
        });

        Schema::create('copyright_complaints', function (Blueprint $table) {
            $table->id();
            $table->foreignId('book_id')->nullable()->constrained()->nullOnDelete();
            $table->string('reporter_name');
            $table->string('reporter_email');
            $table->text('claim');
            $table->string('status', 20)->default('open'); // open, reviewing, resolved, dismissed
            $table->text('resolution_notes')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
        });

        Schema::create('platform_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->text('value')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_settings');
        Schema::dropIfExists('copyright_complaints');
        Schema::dropIfExists('payouts');
    }
};
