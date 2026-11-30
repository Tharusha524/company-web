<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Sinhala/Tamil wording for page sections: {"si": {"items.0.title": "…"}}. English stays in "data". */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('page_sections', function (Blueprint $table) {
            $table->json('translations')->nullable()->after('data');
        });
    }

    public function down(): void
    {
        Schema::table('page_sections', fn (Blueprint $table) => $table->dropColumn('translations'));
    }
};
