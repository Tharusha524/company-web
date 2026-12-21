<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Growth features: online quotations, referrals, newsletter, online workshops (webinars),
 * advertising results, renewal reminders and support ratings.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('quotations', function (Blueprint $table) {
            $table->id();
            $table->string('number', 40)->unique();
            $table->char('token', 40)->unique();                // the customer's private link
            $table->foreignId('lead_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name', 150);
            $table->string('email', 191)->index();
            $table->string('phone', 40)->nullable();
            $table->string('company', 191)->nullable();
            $table->string('title', 191);
            $table->json('items');                              // [{description, quantity, unit_price}]
            $table->decimal('amount', 12, 2);
            $table->string('currency', 3)->default('LKR');
            $table->date('valid_until')->nullable();
            $table->text('notes')->nullable();
            $table->string('status', 20)->default('draft')->index(); // draft | sent | accepted | declined | cancelled
            $table->timestamp('sent_at')->nullable();
            $table->timestamp('first_viewed_at')->nullable();
            $table->timestamp('last_viewed_at')->nullable();
            $table->unsignedInteger('view_count')->default(0);
            $table->timestamp('answered_at')->nullable();
            $table->string('accepted_name', 150)->nullable();   // typed by the customer when accepting
            $table->string('answer_ip', 45)->nullable();
            $table->string('decline_reason', 1000)->nullable();
            $table->timestamps();
        });

        Schema::create('referrals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->nullable()->constrained()->nullOnDelete(); // portal customer who referred
            $table->foreignId('lead_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('referrer_name', 150);
            $table->string('referrer_email', 191)->nullable()->index();
            $table->string('referrer_phone', 40)->nullable();
            $table->string('name', 150);                        // the friend
            $table->string('email', 191)->nullable();
            $table->string('phone', 40)->nullable();
            $table->string('company', 191)->nullable();
            $table->text('message')->nullable();
            $table->string('reward_status', 20)->default('none')->index(); // none | given
            $table->string('reward_note', 191)->nullable();
            $table->timestamp('rewarded_at')->nullable();
            $table->boolean('is_spam')->default(false)->index();
            $table->timestamp('consent_at')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 500)->nullable();
            $table->timestamps();
        });

        Schema::table('customers', function (Blueprint $table) {
            $table->string('referral_code', 12)->nullable()->unique()->after('phone');
        });

        Schema::create('newsletter_subscribers', function (Blueprint $table) {
            $table->id();
            $table->string('email', 191)->unique();
            $table->string('status', 20)->default('pending')->index(); // pending | subscribed | unsubscribed
            $table->char('token', 40)->unique();                // confirm / unsubscribe link
            $table->timestamp('confirmation_sent_at')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('unsubscribed_at')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
        });

        Schema::create('newsletter_campaigns', function (Blueprint $table) {
            $table->id();
            $table->string('subject', 191);
            $table->mediumText('body');
            $table->string('button_text', 60)->nullable();
            $table->string('button_url', 500)->nullable();
            $table->string('status', 20)->default('draft')->index(); // draft | scheduled | sending | sent
            $table->timestamp('scheduled_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('newsletter_deliveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('newsletter_campaign_id')->constrained()->cascadeOnDelete();
            $table->foreignId('newsletter_subscriber_id')->constrained()->cascadeOnDelete();
            $table->string('status', 20)->default('waiting'); // waiting | sent | failed | skipped
            $table->timestamp('sent_at')->nullable();
            $table->unique(['newsletter_campaign_id', 'newsletter_subscriber_id'], 'newsletter_delivery_unique');
            $table->index(['newsletter_campaign_id', 'status']);
        });

        Schema::create('webinars', function (Blueprint $table) {
            $table->id();
            $table->string('title', 191);
            $table->string('slug', 191)->unique();
            $table->string('language', 2)->default('en');       // language the session is held in
            $table->string('summary', 500)->nullable();
            $table->text('description')->nullable();
            $table->string('speaker', 150)->nullable();
            $table->dateTime('starts_at')->index();             // stored in the site timezone
            $table->unsignedSmallInteger('duration_minutes')->default(60);
            $table->unsignedInteger('capacity')->nullable();
            $table->string('join_url', 500)->nullable();        // only sent to people who registered
            $table->string('recording_url', 500)->nullable();
            $table->string('status', 20)->default('draft')->index(); // draft | published | cancelled
            $table->timestamps();
        });

        Schema::create('webinar_registrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('webinar_id')->constrained()->cascadeOnDelete();
            $table->foreignId('lead_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name', 150);
            $table->string('email', 191);
            $table->string('phone', 40)->nullable();
            $table->string('company', 191)->nullable();
            $table->timestamp('day_reminder_at')->nullable();
            $table->timestamp('hour_reminder_at')->nullable();
            $table->timestamp('consent_at')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
            $table->unique(['webinar_id', 'email']);
        });

        // Which advertisement brought the visitor (from the link they clicked).
        Schema::table('leads', function (Blueprint $table) {
            $table->string('ad_source', 60)->nullable()->after('source');
            $table->string('ad_medium', 60)->nullable()->after('ad_source');
            $table->string('ad_campaign', 100)->nullable()->after('ad_medium');
            $table->index(['ad_source', 'ad_campaign']);
            $table->timestamp('won_at')->nullable()->after('last_activity_at')->index();
        });
        DB::table('leads')->where('stage', 'won')->update(['won_at' => DB::raw('updated_at')]);

        Schema::create('analytics_campaigns', function (Blueprint $table) {
            $table->id();
            $table->date('date');
            $table->string('source', 60);
            $table->string('medium', 60)->default('');
            $table->string('campaign', 100)->default('');
            $table->unsignedInteger('visits')->default(0);
            $table->unique(['date', 'source', 'medium', 'campaign'], 'analytics_campaign_unique');
        });

        Schema::table('customer_systems', function (Blueprint $table) {
            // Last reminder sent for the current renewal date: 30, 7 or 1 (days before).
            $table->unsignedSmallInteger('renewal_notice_days')->nullable()->after('renews_on');
        });

        Schema::table('tickets', function (Blueprint $table) {
            $table->unsignedTinyInteger('rating')->nullable()->after('closed_at'); // 1–5 stars from the customer
            $table->string('rating_comment', 1000)->nullable()->after('rating');
            $table->timestamp('rated_at')->nullable()->after('rating_comment');
        });
    }

    public function down(): void
    {
        Schema::table('tickets', fn (Blueprint $t) => $t->dropColumn(['rating', 'rating_comment', 'rated_at']));
        Schema::table('customer_systems', fn (Blueprint $t) => $t->dropColumn('renewal_notice_days'));
        Schema::dropIfExists('analytics_campaigns');
        Schema::table('leads', function (Blueprint $t) {
            $t->dropIndex(['ad_source', 'ad_campaign']);
            $t->dropIndex(['won_at']);
            $t->dropColumn(['ad_source', 'ad_medium', 'ad_campaign', 'won_at']);
        });
        foreach (['webinar_registrations', 'webinars', 'newsletter_deliveries', 'newsletter_campaigns', 'newsletter_subscribers', 'referrals', 'quotations'] as $t) {
            Schema::dropIfExists($t);
        }
        Schema::table('customers', function (Blueprint $t) {
            $t->dropUnique(['referral_code']);
            $t->dropColumn('referral_code');
        });
    }
};
