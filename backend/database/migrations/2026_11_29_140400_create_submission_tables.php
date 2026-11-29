<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Visitor submissions: contact enquiries, quote requests and job applications.
 * Personal data — visible only to authorized staff, deleted by retention policy.
 */
return new class extends Migration
{
    public function up(): void
    {
        $common = function (Blueprint $table): void {
            // new | in_progress | closed | spam
            $table->string('status', 20)->default('new')->index();
            $table->boolean('is_spam')->default(false)->index();
            $table->unsignedTinyInteger('spam_score')->default(0);
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('consent_at')->nullable();
            $table->string('privacy_policy_version', 20)->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 500)->nullable();
            $table->string('source_url', 500)->nullable();
            $table->timestamp('notified_at')->nullable();   // internal email sent
            $table->timestamps();
            $table->index('created_at');
        };

        Schema::create('contact_enquiries', function (Blueprint $table) use ($common) {
            $table->id();
            $table->string('name', 150);
            $table->string('email', 191)->index();
            $table->string('phone', 40)->nullable();
            $table->string('company', 191)->nullable();
            $table->string('subject', 191)->nullable();
            $table->text('message');
            $common($table);
        });

        Schema::create('quote_requests', function (Blueprint $table) use ($common) {
            $table->id();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('service_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 150);
            $table->string('email', 191)->index();
            $table->string('phone', 40)->nullable();
            $table->string('company', 191)->nullable();
            $table->text('description');
            $table->string('budget_range', 50)->nullable();
            $table->string('timeline', 50)->nullable();
            // Optional attachment — private disk, random name
            $table->string('attachment_path', 255)->nullable();
            $table->string('attachment_original_name', 255)->nullable();
            $table->string('attachment_mime', 100)->nullable();
            $table->unsignedBigInteger('attachment_size')->nullable();
            $common($table);
        });

        Schema::create('job_applications', function (Blueprint $table) use ($common) {
            $table->id();
            $table->foreignId('job_position_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 150);
            $table->string('email', 191)->index();
            $table->string('phone', 40);
            $table->string('portfolio_url', 500)->nullable();
            $table->text('cover_letter')->nullable();
            // CV — private disk only, downloaded through authorized signed URLs
            $table->string('cv_path', 255);
            $table->string('cv_original_name', 255);
            $table->string('cv_mime', 100);
            $table->unsignedBigInteger('cv_size');
            $common($table);
        });

        // Internal notes on any submission
        Schema::create('submission_notes', function (Blueprint $table) {
            $table->id();
            $table->morphs('notable');
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->text('body');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['submission_notes', 'job_applications', 'quote_requests', 'contact_enquiries'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
