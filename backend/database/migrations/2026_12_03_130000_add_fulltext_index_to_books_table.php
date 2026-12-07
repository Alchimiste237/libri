<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        if (! in_array($driver, ['mysql', 'mariadb'], true)) {
            return;
        }

        Schema::table('books', function (Blueprint $table) {
            $table->fullText(['title', 'description', 'isbn']);
        });
    }

    public function down(): void
    {
        $driver = Schema::getConnection()->getDriverName();

        if (! in_array($driver, ['mysql', 'mariadb'], true)) {
            return;
        }

        Schema::table('books', function (Blueprint $table) {
            $table->dropFullText(['title', 'description', 'isbn']);
        });
    }
};
