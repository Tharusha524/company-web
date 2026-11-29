<?php

use App\Support\Database\ContentColumns;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Pages, services, products, industries, clients and projects.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('pages', function (Blueprint $table) {
            $table->id();
            $table->json('title');
            $table->string('slug', 191)->unique();
            $table->string('template', 50)->default('default');
            $table->json('excerpt')->nullable();
            $table->foreignId('featured_image_id')->nullable()->constrained('media')->nullOnDelete();
            $table->boolean('is_system')->default(false); // home, about, contact… cannot be deleted
            ContentColumns::all($table);
        });

        Schema::create('page_sections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('page_id')->constrained()->cascadeOnDelete();
            $table->string('type', 50);               // hero, text, cards, cta, faq … (structured, no raw HTML)
            $table->json('data');
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_visible')->default(true);
            $table->timestamps();
            $table->index(['page_id', 'sort_order']);
        });

        foreach (['service_categories', 'product_categories', 'project_categories'] as $name) {
            Schema::create($name, function (Blueprint $table) {
                $table->id();
                $table->json('name');
                $table->string('slug', 191)->unique();
                $table->json('description')->nullable();
                $table->unsignedInteger('sort_order')->default(0);
                $table->timestamps();
            });
        }

        Schema::create('services', function (Blueprint $table) {
            $table->id();
            $table->foreignId('service_category_id')->nullable()->constrained()->nullOnDelete();
            $table->json('title');
            $table->string('slug', 191)->unique();
            $table->json('summary')->nullable();
            $table->json('body')->nullable();          // sanitized rich text
            $table->json('problems')->nullable();      // list
            $table->json('deliverables')->nullable();  // list
            $table->json('technologies')->nullable();  // list
            $table->json('faqs')->nullable();          // [{q, a}]
            $table->string('icon', 50)->nullable();
            $table->foreignId('image_id')->nullable()->constrained('media')->nullOnDelete();
            $table->boolean('is_featured')->default(false)->index();
            ContentColumns::all($table);
        });

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_category_id')->nullable()->constrained()->nullOnDelete();
            $table->json('name');
            $table->string('slug', 191)->unique();
            $table->json('tagline')->nullable();
            $table->json('summary')->nullable();
            $table->json('body')->nullable();
            $table->json('benefits')->nullable();
            $table->json('features')->nullable();      // [{title, text, icon}]
            $table->json('faqs')->nullable();
            $table->string('icon', 50)->nullable();
            $table->foreignId('logo_id')->nullable()->constrained('media')->nullOnDelete();
            $table->foreignId('image_id')->nullable()->constrained('media')->nullOnDelete();
            $table->string('demo_url', 500)->nullable();
            $table->string('video_url', 500)->nullable();
            $table->string('docs_url', 500)->nullable();
            $table->boolean('is_featured')->default(false)->index();
            ContentColumns::all($table);
        });

        Schema::create('product_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained()->cascadeOnDelete();
            $table->foreignId('media_id')->constrained('media')->cascadeOnDelete();
            $table->json('caption')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('industries', function (Blueprint $table) {
            $table->id();
            $table->json('name');
            $table->string('slug', 191)->unique();
            $table->json('summary')->nullable();
            $table->json('body')->nullable();
            $table->json('challenges')->nullable();
            $table->string('icon', 50)->nullable();
            $table->foreignId('image_id')->nullable()->constrained('media')->nullOnDelete();
            ContentColumns::all($table);
        });

        Schema::create('clients', function (Blueprint $table) {
            $table->id();
            $table->string('name', 191);
            $table->foreignId('logo_id')->nullable()->constrained('media')->nullOnDelete();
            $table->string('website_url', 500)->nullable();
            // A client logo may only be shown when written permission exists.
            $table->boolean('display_permission')->default(false);
            $table->boolean('is_visible')->default(false);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
            $table->softDeletes();
        });

        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_category_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('client_id')->nullable()->constrained()->nullOnDelete();
            $table->json('title');
            $table->string('slug', 191)->unique();
            $table->json('client_display_name')->nullable(); // e.g. "A leading supermarket chain"
            $table->boolean('show_client_name')->default(false);
            $table->json('summary')->nullable();
            $table->json('challenge')->nullable();
            $table->json('objectives')->nullable();
            $table->json('solution')->nullable();
            $table->json('implementation')->nullable();
            $table->json('results')->nullable();           // only verified results
            $table->json('technologies')->nullable();
            $table->foreignId('cover_image_id')->nullable()->constrained('media')->nullOnDelete();
            $table->boolean('is_featured')->default(false)->index();
            ContentColumns::all($table);
        });

        Schema::create('project_images', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('media_id')->constrained('media')->cascadeOnDelete();
            $table->json('caption')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        // Relationships between content types
        $pivots = [
            'product_project' => ['product', 'project'],
            'project_service' => ['project', 'service'],
            'product_service' => ['product', 'service'],
            'industry_product' => ['industry', 'product'],
            'industry_project' => ['industry', 'project'],
            'industry_service' => ['industry', 'service'],
        ];
        foreach ($pivots as $name => [$a, $b]) {
            Schema::create($name, function (Blueprint $table) use ($a, $b) {
                $table->foreignId("{$a}_id")->constrained()->cascadeOnDelete();
                $table->foreignId("{$b}_id")->constrained()->cascadeOnDelete();
                $table->primary(["{$a}_id", "{$b}_id"]);
            });
        }
    }

    public function down(): void
    {
        foreach (['industry_service', 'industry_project', 'industry_product', 'product_service', 'project_service', 'product_project',
            'project_images', 'projects', 'clients', 'industries', 'product_images', 'products', 'services',
            'project_categories', 'product_categories', 'service_categories', 'page_sections', 'pages'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
