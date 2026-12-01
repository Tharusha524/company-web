<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Form builder: forms made in the admin (no coding) and what visitors send through them. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('forms', function (Blueprint $table) {
            $table->id();
            $table->string('name', 150);                   // admin name
            $table->string('slug', 100)->unique();         // web address: /forms/{slug}
            $table->json('title');
            $table->json('intro')->nullable();
            $table->json('fields');                        // [{key, label, type, required, options, placeholder, help}]
            $table->json('submit_label')->nullable();
            $table->json('success_message')->nullable();
            $table->json('notify_emails')->nullable();     // empty = enquiry recipients
            $table->boolean('creates_lead')->default(true); // add senders to the sales pipeline
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('form_submissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('form_id')->constrained()->cascadeOnDelete();
            $table->foreignId('lead_id')->nullable()->constrained()->nullOnDelete();
            $table->json('data');                          // {field key: value}
            $table->string('name', 150)->nullable();       // copied from the fields, for lists and leads
            $table->string('email', 191)->nullable()->index();
            $table->string('phone', 40)->nullable();
            $table->string('company', 191)->nullable();
            $table->string('status', 20)->default('new')->index(); // new | in_progress | closed
            $table->boolean('is_spam')->default(false)->index();
            $table->unsignedTinyInteger('spam_score')->default(0);
            $table->timestamp('consent_at')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 500)->nullable();
            $table->timestamps();
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('form_submissions');
        Schema::dropIfExists('forms');
    }
};
