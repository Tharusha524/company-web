<?php

use App\Support\Database\ContentColumns;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Blog/insights, team, testimonials and careers.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('post_categories', function (Blueprint $table) {
            $table->id();
            $table->json('name');
            $table->string('slug', 191)->unique();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('tags', function (Blueprint $table) {
            $table->id();
            $table->json('name');
            $table->string('slug', 191)->unique();
            $table->timestamps();
        });

        Schema::create('posts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('post_category_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('author_id')->nullable()->constrained('users')->nullOnDelete();
            $table->json('title');
            $table->string('slug', 191)->unique();
            $table->json('excerpt')->nullable();
            $table->json('body')->nullable();               // sanitized rich text
            $table->foreignId('cover_image_id')->nullable()->constrained('media')->nullOnDelete();
            $table->unsignedSmallInteger('reading_minutes')->nullable();
            $table->boolean('is_featured')->default(false)->index();
            ContentColumns::all($table);
        });

        Schema::create('post_tag', function (Blueprint $table) {
            $table->foreignId('post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tag_id')->constrained()->cascadeOnDelete();
            $table->primary(['post_id', 'tag_id']);
        });

        Schema::create('team_members', function (Blueprint $table) {
            $table->id();
            $table->string('name', 191);
            $table->json('role');
            $table->json('bio')->nullable();               // approved biography only
            $table->foreignId('photo_id')->nullable()->constrained('media')->nullOnDelete();
            $table->json('social_links')->nullable();
            $table->boolean('is_leadership')->default(false);
            $table->boolean('is_visible')->default(false);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('testimonials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->string('author_name', 191);
            $table->json('author_title')->nullable();
            $table->string('company_name', 191)->nullable();
            $table->json('quote');
            $table->foreignId('photo_id')->nullable()->constrained('media')->nullOnDelete();
            $table->boolean('consent_obtained')->default(false);
            // pending | approved | rejected — only approved + consented + visible is ever public
            $table->string('approval_status', 20)->default('pending')->index();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->boolean('is_visible')->default(false);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('job_positions', function (Blueprint $table) {
            $table->id();
            $table->json('title');
            $table->string('slug', 191)->unique();
            $table->string('department', 100)->nullable();
            $table->string('location', 150)->nullable();
            $table->string('employment_type', 30)->default('full_time'); // full_time, part_time, contract, internship
            $table->json('summary')->nullable();
            $table->json('description')->nullable();
            $table->json('requirements')->nullable();
            $table->date('closing_date')->nullable()->index();
            ContentColumns::all($table);
        });
    }

    public function down(): void
    {
        foreach (['job_positions', 'testimonials', 'team_members', 'post_tag', 'posts', 'tags', 'post_categories'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
