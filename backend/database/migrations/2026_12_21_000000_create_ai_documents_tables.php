<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Private PDFs the AI assistant reads (never shown or linked to visitors). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ai_documents', function (Blueprint $table) {
            $table->id();
            $table->string('title', 191);
            $table->string('original_name', 191);
            $table->string('path', 255);
            $table->unsignedInteger('size');
            $table->unsignedSmallInteger('pages')->default(0);
            $table->unsignedInteger('characters')->default(0);
            // ready = the AI can use it; empty = no readable text (scanned pages)
            $table->string('status', 20)->default('ready');
            $table->boolean('is_active')->default(true);
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('ai_document_chunks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('ai_document_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('position');
            $table->unsignedSmallInteger('page')->default(1);
            $table->text('text');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_document_chunks');
        Schema::dropIfExists('ai_documents');
    }
};
