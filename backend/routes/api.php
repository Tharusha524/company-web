<?php

use App\Http\Controllers\Api\V1\Admin\ActivityLogController;
use App\Http\Controllers\Api\V1\Admin\CollectionController;
use App\Http\Controllers\Api\V1\Admin\ContentController;
use App\Http\Controllers\Api\V1\Admin\DashboardController;
use App\Http\Controllers\Api\V1\Admin\InboxController;
use App\Http\Controllers\Api\V1\Admin\MeController;
use App\Http\Controllers\Api\V1\Admin\MediaController;
use App\Http\Controllers\Api\V1\Admin\MenusController;
use App\Http\Controllers\Api\V1\Admin\PagesController;
use App\Http\Controllers\Api\V1\Admin\ProductGalleryController;
use App\Http\Controllers\Api\V1\Admin\SettingsController;
use App\Http\Controllers\Api\V1\Admin\SiteTextsController;
use App\Http\Controllers\Api\V1\Admin\UsersController;
use App\Http\Controllers\Api\V1\FormController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\PublicContentController as Content;
use App\Http\Controllers\Api\V1\RedirectLookupController;
use App\Http\Controllers\Api\V1\SearchController;
use Illuminate\Support\Facades\Route;

/*
| All routes here are prefixed with /api/v1 (see bootstrap/app.php).
| Authentication routes (login, logout, 2FA, password reset) are provided by
| Laravel Fortify under /api/v1/auth (see config/fortify.php).
*/

Route::get('/health', HealthController::class)->middleware('throttle:30,1');

/* Public website content — published items only, cached, rate limited. ?lang=en|si|ta */
Route::middleware(['throttle:public-api', 'locale'])->group(function () {
    Route::get('/settings', [Content::class, 'settings']);
    Route::get('/menus/{location}', [Content::class, 'menu'])->where('location', '[a-z_]+');
    Route::get('/pages/{slug}', [Content::class, 'page']);

    Route::get('/products', [Content::class, 'products']);
    Route::get('/products/{slug}', [Content::class, 'product']);
    Route::get('/services', [Content::class, 'services']);
    Route::get('/services/{slug}', [Content::class, 'service']);
    Route::get('/industries', [Content::class, 'industries']);
    Route::get('/industries/{slug}', [Content::class, 'industry']);
    Route::get('/projects', [Content::class, 'projects']);
    Route::get('/projects/{slug}', [Content::class, 'project']);

    Route::get('/insights', [Content::class, 'insights']);
    Route::get('/insights/categories', [Content::class, 'insightCategories']);
    Route::get('/insights/{slug}', [Content::class, 'insight']);

    Route::get('/team', [Content::class, 'team']);
    Route::get('/testimonials', [Content::class, 'testimonials']);
    Route::get('/clients', [Content::class, 'clients']);
    Route::get('/careers', [Content::class, 'careers']);
    Route::get('/careers/{slug}', [Content::class, 'career']);

    Route::get('/search', SearchController::class);
    Route::get('/redirect', RedirectLookupController::class);
});

/* Public forms — token first (time trap), then submit. Strict rate limits. */
Route::get('/forms/token', [FormController::class, 'token'])->middleware('throttle:public-api');
Route::middleware(['stateful', 'throttle:forms'])->group(function () {
    Route::post('/contact', [FormController::class, 'contact']);
    Route::post('/quote-requests', [FormController::class, 'quote']);
    Route::post('/careers/{slug}/apply', [FormController::class, 'apply']);
});

/* Admin API */
Route::prefix('admin')->middleware(['stateful', 'auth:sanctum', 'active'])->group(function () {
    // Available before 2FA is set up, so the admin SPA can guide the user to enable it.
    Route::get('/me', MeController::class);

    Route::middleware('2fa.required')->group(function () {
        Route::get('/activity-logs', [ActivityLogController::class, 'index']);
        Route::get('/dashboard', DashboardController::class);
        Route::get('/users/options', [DashboardController::class, 'userOptions']);

        // Generic content editing: products, services, industries, projects, posts, jobs
        Route::prefix('content/{type}')->where(['type' => '[a-z]+', 'id' => '[0-9]+', 'revision' => '[0-9]+'])->group(function () {
            Route::get('/', [ContentController::class, 'index']);
            Route::post('/', [ContentController::class, 'store']);
            Route::get('/{id}', [ContentController::class, 'show']);
            Route::put('/{id}', [ContentController::class, 'update']);
            Route::delete('/{id}', [ContentController::class, 'destroy']);
            Route::post('/{id}/restore', [ContentController::class, 'restore']);
            Route::get('/{id}/revisions', [ContentController::class, 'revisions']);
            Route::post('/{id}/revisions/{revision}/restore', [ContentController::class, 'restoreRevision']);
        });

        // Pages (structured sections), menus, settings, users
        Route::get('/pages', [PagesController::class, 'index']);
        Route::get('/pages/{id}', [PagesController::class, 'show'])->whereNumber('id');
        Route::put('/pages/{id}', [PagesController::class, 'update'])->whereNumber('id');
        Route::get('/menus', [MenusController::class, 'index']);
        Route::put('/menus/{location}', [MenusController::class, 'update'])->where('location', '[a-z_]+');
        Route::get('/settings', [SettingsController::class, 'index']);
        Route::put('/settings', [SettingsController::class, 'update']);
        Route::get('/users', [UsersController::class, 'index']);
        Route::post('/users', [UsersController::class, 'store'])->middleware('throttle:20,1');
        Route::patch('/users/{id}', [UsersController::class, 'update'])->whereNumber('id');
        Route::post('/users/{id}/reset-two-factor', [UsersController::class, 'resetTwoFactor'])->whereNumber('id');
        Route::post('/users/{id}/password-link', [UsersController::class, 'sendPasswordLink'])->whereNumber('id')->middleware('throttle:10,1');

        // Simple lists: team, testimonials, clients, categories, tags, redirects
        Route::prefix('collections/{type}')->where(['type' => 'team|clients|testimonials|product-categories|service-categories|project-categories|post-categories|tags|redirects', 'id' => '[0-9]+'])->group(function () {
            Route::get('/', [CollectionController::class, 'index']);
            Route::post('/', [CollectionController::class, 'store']);
            Route::put('/{id}', [CollectionController::class, 'update']);
            Route::delete('/{id}', [CollectionController::class, 'destroy']);
        });
        Route::post('/testimonials/{id}/{decision}', [CollectionController::class, 'review'])->whereNumber('id')->where('decision', 'approve|reject');

        // Inbox: enquiries, quotes, applications
        Route::prefix('inbox/{type}')->where(['type' => 'enquiries|quotes|applications', 'id' => '[0-9]+'])->group(function () {
            Route::get('/', [InboxController::class, 'index']);
            Route::get('/export', [InboxController::class, 'export'])->middleware('throttle:10,1');
            Route::get('/{id}', [InboxController::class, 'show']);
            Route::patch('/{id}', [InboxController::class, 'update']);
            Route::post('/{id}/notes', [InboxController::class, 'addNote']);
            Route::get('/{id}/file', [InboxController::class, 'download'])->middleware('throttle:30,1');
            Route::delete('/{id}', [InboxController::class, 'destroy']);
        });

        // Product screenshots (product page gallery) and website wording
        Route::get('/products/{id}/gallery', [ProductGalleryController::class, 'show'])->whereNumber('id');
        Route::put('/products/{id}/gallery', [ProductGalleryController::class, 'update'])->whereNumber('id');
        Route::get('/site-texts', [SiteTextsController::class, 'index']);
        Route::put('/site-texts', [SiteTextsController::class, 'update']);

        Route::get('/media', [MediaController::class, 'index']);
        Route::post('/media', [MediaController::class, 'store'])->middleware('throttle:60,1');
        Route::patch('/media/{media}', [MediaController::class, 'update']);
        Route::delete('/media/{media}', [MediaController::class, 'destroy']);
    });
});
