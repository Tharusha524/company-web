<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * WhatsApp chats answered by the AI bot and staff. One conversation per WhatsApp number.
 * Leads can now also come from WhatsApp, where there is a phone number but no email.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('whatsapp_conversations', function (Blueprint $table) {
            $table->id();
            $table->string('wa_id', 32)->unique();               // customer's number in international form, digits only
            $table->string('name', 150)->nullable();             // WhatsApp profile name
            $table->string('mode', 10)->default('bot');          // bot | human (staff answering)
            $table->string('status', 10)->default('open')->index(); // open | closed
            $table->string('handover_reason', 191)->nullable();
            $table->foreignId('lead_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('unread')->default(0);
            // WhatsApp only allows free-form replies within 24 hours of the customer's last message.
            $table->timestamp('last_customer_message_at')->nullable();
            $table->timestamp('last_message_at')->nullable()->index();
            $table->timestamps();
        });

        Schema::create('whatsapp_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('conversation_id')->constrained('whatsapp_conversations')->cascadeOnDelete();
            $table->string('direction', 3);                       // in | out
            $table->string('sender', 10);                         // customer | bot | staff
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('wa_message_id', 191)->nullable()->unique();
            $table->string('type', 20)->default('text');
            $table->text('body');
            $table->string('status', 12)->nullable();             // received | sent | delivered | read | failed
            $table->string('error', 191)->nullable();
            $table->timestamp('handled_at')->nullable();          // inbound: when the bot dealt with it
            $table->timestamps();
            $table->index(['conversation_id', 'id']);
        });

        Schema::table('leads', function (Blueprint $table) {
            $table->string('email', 191)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('whatsapp_messages');
        Schema::dropIfExists('whatsapp_conversations');
    }
};
