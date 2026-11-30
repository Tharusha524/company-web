<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Privacy-friendly visitor statistics: no cookies, no IP addresses stored.
 * Only daily totals are kept; the anonymous visitor hash (rotated daily) is
 * used for same-day unique counting and deleted after two days.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('analytics_daily', function (Blueprint $table) {
            $table->date('date')->primary();
            $table->unsignedInteger('views')->default(0);
            $table->unsignedInteger('visitors')->default(0);
            $table->unsignedInteger('mobile_views')->default(0);
        });

        Schema::create('analytics_pages', function (Blueprint $table) {
            $table->id();
            $table->date('date');
            $table->string('path', 191);
            $table->unsignedInteger('views')->default(0);
            $table->unique(['date', 'path']);
        });

        Schema::create('analytics_sources', function (Blueprint $table) {
            $table->id();
            $table->date('date');
            $table->string('source', 100); // referring website, or "Direct"
            $table->unsignedInteger('views')->default(0);
            $table->unique(['date', 'source']);
        });

        Schema::create('analytics_visitors', function (Blueprint $table) {
            $table->date('date');
            $table->char('hash', 40);
            $table->primary(['date', 'hash']);
        });
    }

    public function down(): void
    {
        foreach (['analytics_visitors', 'analytics_sources', 'analytics_pages', 'analytics_daily'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
