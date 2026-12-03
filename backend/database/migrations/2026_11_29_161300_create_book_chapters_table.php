<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('book_chapters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('book_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('position')->default(1);
            $table->string('title');
            $table->longText('content');
            $table->unsignedInteger('word_count')->default(0);
            $table->timestamps();

            $table->unique(['book_id', 'position']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('book_chapters');
    }
};
