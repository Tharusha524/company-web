<?php

use App\Support\Database\ContentColumns;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Customer portal: customer accounts (separate from staff), their systems, documents,
 * invoices and payments, support tickets; plus the public help centre.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('company', 191);
            $table->string('name', 150);
            $table->string('email', 191)->unique();
            $table->string('phone', 40)->nullable();
            $table->string('password')->nullable();          // set by the customer from the invitation email
            $table->boolean('is_active')->default(true);
            $table->timestamp('last_login_at')->nullable();
            $table->text('notes')->nullable();              // staff only
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('customer_password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('customer_systems', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 150);                    // e.g. "Supermarket POS — Main branch"
            $table->string('plan', 100)->nullable();
            $table->date('starts_on')->nullable();
            $table->date('renews_on')->nullable();
            $table->string('status', 20)->default('active'); // active | expired | suspended
            $table->text('notes')->nullable();              // visible to the customer
            $table->timestamps();
        });

        Schema::create('customer_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $table->string('title', 191);
            $table->string('path', 255);                    // private disk, random name
            $table->string('original_name', 255);
            $table->string('mime', 100);
            $table->unsignedBigInteger('size');
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $table->string('number', 40)->unique();
            $table->string('title', 191);
            $table->json('items');                          // [{description, quantity, unit_price}]
            $table->decimal('amount', 12, 2);
            $table->string('currency', 3)->default('LKR');
            $table->date('due_on')->nullable();
            $table->string('status', 20)->default('unpaid')->index(); // unpaid | paid | cancelled
            $table->timestamp('paid_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained()->cascadeOnDelete();
            $table->string('gateway', 20);                  // payhere | manual
            $table->string('reference', 100)->nullable();   // PayHere payment id
            $table->decimal('amount', 12, 2);
            $table->string('currency', 3);
            $table->string('status', 20);                   // success | failed | cancelled | pending
            $table->json('payload')->nullable();            // gateway response, card details never stored
            $table->timestamps();
            $table->index(['gateway', 'reference']);
        });

        Schema::create('tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('subject', 191);
            $table->string('priority', 10)->default('normal');  // low | normal | high | urgent
            // open = waiting for DIO · answered = waiting for the customer · closed
            $table->string('status', 20)->default('open')->index();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('last_reply_at')->nullable()->index();
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('ticket_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ticket_id')->constrained()->cascadeOnDelete();
            $table->foreignId('customer_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->text('body');
            $table->boolean('is_internal')->default(false); // staff-only note
            $table->string('attachment_path', 255)->nullable();
            $table->string('attachment_name', 255)->nullable();
            $table->string('attachment_mime', 100)->nullable();
            $table->unsignedBigInteger('attachment_size')->nullable();
            $table->timestamps();
        });

        Schema::table('bookings', function (Blueprint $table) {
            $table->foreignId('customer_id')->nullable()->after('lead_id')->constrained()->nullOnDelete();
        });

        Schema::create('help_articles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->json('title');
            $table->string('slug', 191)->unique();
            $table->json('summary')->nullable();
            $table->json('body')->nullable();
            $table->string('video_url', 500)->nullable();
            $table->boolean('is_featured')->default(false);
            ContentColumns::publication($table);
            ContentColumns::seo($table);
            ContentColumns::authorship($table);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('help_articles');
        Schema::table('bookings', fn (Blueprint $t) => $t->dropConstrainedForeignId('customer_id'));
        foreach (['ticket_messages', 'tickets', 'payments', 'invoices', 'customer_documents', 'customer_systems', 'customer_password_reset_tokens', 'customers'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
