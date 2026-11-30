<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Sales: a "lead" is one potential customer (grouped by email) moving through the
 * pipeline. Messages, quote requests, brochure downloads and demo bookings attach to it.
 * Also: product brochures, booking calendar and pricing plans.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('leads', function (Blueprint $table) {
            $table->id();
            $table->string('name', 150);
            $table->string('email', 191)->index();
            $table->string('phone', 40)->nullable();
            $table->string('company', 191)->nullable();
            $table->string('source', 30);                       // enquiry | quote | brochure | booking
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            // new | contacted | demo | proposal | won | lost
            $table->string('stage', 20)->default('new')->index();
            $table->decimal('value', 12, 2)->nullable();        // expected deal value (LKR)
            $table->date('follow_up_at')->nullable()->index();
            $table->date('reminded_on')->nullable();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('last_activity_at')->nullable()->index();
            $table->timestamps();
        });

        foreach (['contact_enquiries', 'quote_requests'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->foreignId('lead_id')->nullable()->after('id')->constrained()->nullOnDelete();
            });
        }

        Schema::table('products', function (Blueprint $table) {
            $table->foreignId('brochure_id')->nullable()->after('image_id')->constrained('media')->nullOnDelete();
        });

        Schema::create('brochure_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('lead_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 150);
            $table->string('email', 191)->index();
            $table->string('phone', 40)->nullable();
            $table->string('company', 191)->nullable();
            $table->boolean('is_spam')->default(false)->index();
            $table->unsignedTinyInteger('spam_score')->default(0);
            $table->timestamp('consent_at')->nullable();
            $table->string('privacy_policy_version', 20)->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 500)->nullable();
            $table->timestamps();
            $table->index('created_at');
        });

        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('type', 20)->default('demo');       // demo | training
            $table->foreignId('lead_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 150);
            $table->string('email', 191)->index();
            $table->string('phone', 40)->nullable();
            $table->string('company', 191)->nullable();
            $table->dateTime('starts_at')->index();             // stored in the site timezone
            $table->unsignedSmallInteger('duration_minutes')->default(60);
            $table->string('mode', 20)->default('online');      // online | onsite | phone
            $table->text('notes')->nullable();
            $table->string('status', 20)->default('confirmed')->index(); // confirmed | cancelled | completed
            $table->char('token', 40)->unique();                // customer's manage/cancel link
            $table->boolean('is_spam')->default(false)->index();
            $table->timestamp('consent_at')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 500)->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();
        });

        Schema::create('plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->json('name');
            $table->json('price_label')->nullable();           // "LKR 25,000" or "Contact us"
            $table->string('period', 20)->nullable();          // one_time | month | year
            $table->json('description')->nullable();
            $table->json('features')->nullable();              // one feature per line
            $table->boolean('is_highlighted')->default(false);
            $table->boolean('is_visible')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('plans');
        Schema::dropIfExists('bookings');
        Schema::dropIfExists('brochure_requests');
        Schema::table('products', fn (Blueprint $t) => $t->dropConstrainedForeignId('brochure_id'));
        foreach (['contact_enquiries', 'quote_requests'] as $name) {
            Schema::table($name, fn (Blueprint $t) => $t->dropConstrainedForeignId('lead_id'));
        }
        Schema::dropIfExists('leads');
    }
};
