<?php

use App\Http\Controllers\Api\V1\Admin\ActivityLogController;
use App\Http\Controllers\Api\V1\Admin\AdResultsController;
use App\Http\Controllers\Api\V1\Admin\AiAssistController;
use App\Http\Controllers\Api\V1\Admin\AiDocumentsController;
use App\Http\Controllers\Api\V1\Admin\AnalyticsController;
use App\Http\Controllers\Api\V1\Admin\ApprovalsController;
use App\Http\Controllers\Api\V1\Admin\BackupController;
use App\Http\Controllers\Api\V1\Admin\BookingsController;
use App\Http\Controllers\Api\V1\Admin\CalculatorsController;
use App\Http\Controllers\Api\V1\Admin\CollectionController;
use App\Http\Controllers\Api\V1\Admin\ContentController;
use App\Http\Controllers\Api\V1\Admin\CustomersController;
use App\Http\Controllers\Api\V1\Admin\DashboardController;
use App\Http\Controllers\Api\V1\Admin\EventsController as AdminEventsController;
use App\Http\Controllers\Api\V1\Admin\FormsController;
use App\Http\Controllers\Api\V1\Admin\InboxController;
use App\Http\Controllers\Api\V1\Admin\LeadsController;
use App\Http\Controllers\Api\V1\Admin\MeController;
use App\Http\Controllers\Api\V1\Admin\MediaController;
use App\Http\Controllers\Api\V1\Admin\MenusController;
use App\Http\Controllers\Api\V1\Admin\NewsletterController;
use App\Http\Controllers\Api\V1\Admin\PagesController;
use App\Http\Controllers\Api\V1\Admin\ProductGalleryController;
use App\Http\Controllers\Api\V1\Admin\QuizController;
use App\Http\Controllers\Api\V1\Admin\QuotationsController;
use App\Http\Controllers\Api\V1\Admin\ReferralsController;
use App\Http\Controllers\Api\V1\Admin\SettingsController;
use App\Http\Controllers\Api\V1\Admin\SiteTextsController;
use App\Http\Controllers\Api\V1\Admin\TicketsController;
use App\Http\Controllers\Api\V1\Admin\TranslationsController;
use App\Http\Controllers\Api\V1\Admin\UsersController;
use App\Http\Controllers\Api\V1\Admin\WhatsAppController;
use App\Http\Controllers\Api\V1\AssistantController;
use App\Http\Controllers\Api\V1\EventsController;
use App\Http\Controllers\Api\V1\FormBuilderController;
use App\Http\Controllers\Api\V1\FormController;
use App\Http\Controllers\Api\V1\GrowthController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\HelpController;
use App\Http\Controllers\Api\V1\PaymentNotifyController;
use App\Http\Controllers\Api\V1\Portal\PortalAuthController;
use App\Http\Controllers\Api\V1\Portal\PortalController;
use App\Http\Controllers\Api\V1\PublicContentController as Content;
use App\Http\Controllers\Api\V1\QuotationController;
use App\Http\Controllers\Api\V1\RedirectLookupController;
use App\Http\Controllers\Api\V1\SalesController;
use App\Http\Controllers\Api\V1\SearchController;
use App\Http\Controllers\Api\V1\TrackController;
use App\Http\Controllers\Api\V1\WhatsAppWebhookController;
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

    Route::get('/plans', [SalesController::class, 'plans']);
    // "token" is reserved for the anti-spam form token below.
    Route::get('/forms/{slug}', [FormBuilderController::class, 'show'])->where('slug', '(?!token$)[a-z0-9-]+');
    Route::post('/assistant', AssistantController::class)->middleware('throttle:15,1');
    Route::get('/help', [HelpController::class, 'index']);
    Route::get('/help/{slug}', [HelpController::class, 'show']);
    Route::get('/calculators', [GrowthController::class, 'calculators']);
    Route::get('/google-reviews', [GrowthController::class, 'googleReviews']);
    Route::get('/events', [EventsController::class, 'index']);
    Route::get('/events/{slug}', [EventsController::class, 'show']);
    Route::get('/search', SearchController::class);
    Route::get('/redirect', RedirectLookupController::class);
});

/* Demo booking calendar (not cached: free slots change). The token is the customer's private link. */
Route::get('/booking/slots', [SalesController::class, 'slots'])->middleware('throttle:public-api');
Route::get('/bookings/{token}', [SalesController::class, 'showBooking'])->middleware('throttle:30,1');
Route::post('/bookings/{token}/cancel', [SalesController::class, 'cancelBooking'])->middleware('throttle:10,1');

/* Online quotations (the 40-character token is the customer's private link). */
Route::get('/quotations/{token}', [QuotationController::class, 'show'])->middleware('throttle:30,1');
Route::post('/quotations/{token}/accept', [QuotationController::class, 'accept'])->middleware('throttle:10,1');
Route::post('/quotations/{token}/decline', [QuotationController::class, 'decline'])->middleware('throttle:10,1');

/* Newsletter links from emails, and customers' personal invitation links. */
Route::post('/newsletter/{token}/confirm', [GrowthController::class, 'confirmNewsletter'])->middleware('throttle:30,1');
Route::post('/newsletter/{token}/unsubscribe', [GrowthController::class, 'unsubscribe'])->middleware('throttle:30,1');
Route::get('/invites/{code}', [GrowthController::class, 'showInvite'])->middleware('throttle:30,1');

/* PayHere payment notification (server to server, signature checked). */
Route::post('/payments/payhere/notify', PaymentNotifyController::class)->middleware('throttle:60,1');

/* WhatsApp bot webhook (Meta to server; POST is signed with the app secret). */
Route::get('/whatsapp/webhook', [WhatsAppWebhookController::class, 'verify'])->middleware('throttle:20,1');
Route::post('/whatsapp/webhook', [WhatsAppWebhookController::class, 'receive'])->middleware('throttle:600,1');

/* Customer portal — separate customer accounts (guard "customer"), session cookies like the admin. */
Route::prefix('portal')->middleware('stateful')->group(function () {
    Route::post('/login', [PortalAuthController::class, 'login'])->middleware('throttle:10,1');
    Route::post('/forgot-password', [PortalAuthController::class, 'forgotPassword'])->middleware('throttle:5,1');
    Route::post('/reset-password', [PortalAuthController::class, 'resetPassword'])->middleware('throttle:10,1');

    Route::middleware(['auth:customer', 'customer.active'])->group(function () {
        Route::get('/me', [PortalAuthController::class, 'me']);
        Route::post('/logout', [PortalAuthController::class, 'logout']);
        Route::post('/password', [PortalAuthController::class, 'changePassword'])->middleware('throttle:10,1');
        Route::get('/dashboard', [PortalController::class, 'dashboard']);
        Route::get('/systems', [PortalController::class, 'systems']);
        Route::get('/documents', [PortalController::class, 'documents']);
        Route::get('/documents/{id}/download', [PortalController::class, 'downloadDocument'])->whereNumber('id');
        Route::get('/invoices', [PortalController::class, 'invoices']);
        Route::post('/invoices/{id}/pay', [PortalController::class, 'pay'])->whereNumber('id');
        Route::get('/tickets', [PortalController::class, 'tickets']);
        Route::post('/tickets', [PortalController::class, 'createTicket'])->middleware('throttle:10,1');
        Route::get('/tickets/{id}', [PortalController::class, 'showTicket'])->whereNumber('id');
        Route::post('/tickets/{id}/reply', [PortalController::class, 'replyTicket'])->whereNumber('id')->middleware('throttle:20,1');
        Route::post('/tickets/{id}/close', [PortalController::class, 'closeTicket'])->whereNumber('id');
        Route::post('/tickets/{id}/rate', [PortalController::class, 'rateTicket'])->whereNumber('id')->middleware('throttle:20,1');
        Route::get('/referrals', [PortalController::class, 'referrals']);
        Route::post('/referrals', [PortalController::class, 'refer'])->middleware('throttle:10,1');
        Route::get('/tickets/{id}/messages/{messageId}/attachment', [PortalController::class, 'ticketAttachment'])->whereNumber(['id', 'messageId']);
        Route::get('/trainings', [PortalController::class, 'trainings']);
        Route::post('/trainings', [PortalController::class, 'bookTraining'])->middleware('throttle:10,1');
        Route::post('/trainings/{id}/cancel', [PortalController::class, 'cancelTraining'])->whereNumber('id');
    });
});

/* Anonymous page-view counter (no cookies). */
Route::post('/track', TrackController::class)->middleware('throttle:120,1');

/* Public forms — token first (time trap), then submit. Strict rate limits. */
Route::get('/forms/token', [FormController::class, 'token'])->middleware('throttle:public-api');
Route::middleware(['stateful', 'throttle:forms'])->group(function () {
    Route::post('/contact', [FormController::class, 'contact']);
    Route::post('/quote-requests', [FormController::class, 'quote']);
    Route::post('/careers/{slug}/apply', [FormController::class, 'apply']);
    Route::post('/bookings', [SalesController::class, 'book']);
    Route::post('/forms/{slug}/submit', [FormBuilderController::class, 'submit'])->where('slug', '[a-z0-9-]+');
    Route::post('/newsletter', [GrowthController::class, 'subscribe']);
    Route::post('/referrals', [GrowthController::class, 'refer']);
    Route::post('/invites/{code}', [GrowthController::class, 'acceptInvite']);
    Route::post('/events/{slug}/register', [EventsController::class, 'register']);
    Route::post('/products/{slug}/brochure', [SalesController::class, 'brochure']);
});

/* Admin API */
Route::prefix('admin')->middleware(['stateful', 'auth:sanctum', 'active'])->group(function () {
    // Available before 2FA is set up, so the admin SPA can guide the user to enable it.
    Route::get('/me', MeController::class);

    Route::middleware('2fa.required')->group(function () {
        Route::get('/activity-logs', [ActivityLogController::class, 'index']);
        Route::get('/dashboard', DashboardController::class);
        Route::get('/analytics', AnalyticsController::class);
        Route::post('/analytics/report', [AnalyticsController::class, 'emailReport'])->middleware('throttle:5,1');
        Route::get('/ads', AdResultsController::class);
        Route::post('/backups/{kind}', [BackupController::class, 'download'])->where('kind', 'database|files')->middleware('throttle:5,1');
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
        Route::prefix('collections/{type}')->where(['type' => 'team|clients|testimonials|plans|product-categories|service-categories|project-categories|post-categories|tags|redirects', 'id' => '[0-9]+'])->group(function () {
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

        // AI writing help, approvals, form builder
        Route::get('/ai/status', [AiAssistController::class, 'status']);
        Route::post('/ai/assist', AiAssistController::class)->middleware('throttle:30,1');
        Route::get('/ai/documents', [AiDocumentsController::class, 'index']);
        Route::post('/ai/documents', [AiDocumentsController::class, 'store'])->middleware('throttle:20,1');
        Route::patch('/ai/documents/{id}', [AiDocumentsController::class, 'update'])->whereNumber('id');
        Route::delete('/ai/documents/{id}', [AiDocumentsController::class, 'destroy'])->whereNumber('id');
        Route::get('/approvals', ApprovalsController::class);
        Route::post('/content/{type}/{id}/send-back', [ContentController::class, 'sendBack'])->where(['type' => '[a-z]+', 'id' => '[0-9]+']);
        Route::get('/forms', [FormsController::class, 'index']);
        Route::post('/forms', [FormsController::class, 'store']);
        Route::get('/forms/{id}', [FormsController::class, 'show'])->whereNumber('id');
        Route::put('/forms/{id}', [FormsController::class, 'update'])->whereNumber('id');
        Route::delete('/forms/{id}', [FormsController::class, 'destroy'])->whereNumber('id');
        Route::get('/forms/{id}/submissions', [FormsController::class, 'submissions'])->whereNumber('id');
        Route::patch('/forms/{id}/submissions/{submissionId}', [FormsController::class, 'updateSubmission'])->whereNumber(['id', 'submissionId']);
        Route::get('/forms/{id}/export', [FormsController::class, 'export'])->whereNumber('id')->middleware('throttle:10,1');

        // WhatsApp chats (AI bot + staff)
        Route::get('/whatsapp', [WhatsAppController::class, 'index']);
        Route::get('/whatsapp/{id}', [WhatsAppController::class, 'show'])->whereNumber('id');
        Route::post('/whatsapp/{id}/reply', [WhatsAppController::class, 'reply'])->whereNumber('id')->middleware('throttle:60,1');
        Route::patch('/whatsapp/{id}', [WhatsAppController::class, 'update'])->whereNumber('id');

        // Customer portal accounts and the support desk
        Route::get('/customers', [CustomersController::class, 'index']);
        Route::post('/customers', [CustomersController::class, 'store'])->middleware('throttle:30,1');
        Route::get('/customers/{id}', [CustomersController::class, 'show'])->whereNumber('id');
        Route::put('/customers/{id}', [CustomersController::class, 'update'])->whereNumber('id');
        Route::post('/customers/{id}/invite', [CustomersController::class, 'invite'])->whereNumber('id')->middleware('throttle:10,1');
        Route::post('/customers/{id}/systems', [CustomersController::class, 'saveSystem'])->whereNumber('id');
        Route::put('/customers/{id}/systems/{systemId}', [CustomersController::class, 'saveSystem'])->whereNumber(['id', 'systemId']);
        Route::delete('/customers/{id}/systems/{systemId}', [CustomersController::class, 'deleteSystem'])->whereNumber(['id', 'systemId']);
        Route::post('/customers/{id}/documents', [CustomersController::class, 'uploadDocument'])->whereNumber('id')->middleware('throttle:30,1');
        Route::get('/customers/{id}/documents/{docId}', [CustomersController::class, 'downloadDocument'])->whereNumber(['id', 'docId']);
        Route::delete('/customers/{id}/documents/{docId}', [CustomersController::class, 'deleteDocument'])->whereNumber(['id', 'docId']);
        Route::post('/customers/{id}/invoices', [CustomersController::class, 'createInvoice'])->whereNumber('id');
        Route::patch('/customers/{id}/invoices/{invoiceId}', [CustomersController::class, 'updateInvoice'])->whereNumber(['id', 'invoiceId']);
        Route::get('/tickets', [TicketsController::class, 'index']);
        Route::get('/tickets/{id}', [TicketsController::class, 'show'])->whereNumber('id');
        Route::post('/tickets/{id}/reply', [TicketsController::class, 'reply'])->whereNumber('id');
        Route::patch('/tickets/{id}', [TicketsController::class, 'update'])->whereNumber('id');
        Route::get('/tickets/{id}/messages/{messageId}/attachment', [TicketsController::class, 'attachment'])->whereNumber(['id', 'messageId']);

        // Sales pipeline, bookings and the product finder quiz
        Route::get('/leads', [LeadsController::class, 'index']);
        Route::get('/leads/{id}', [LeadsController::class, 'show'])->whereNumber('id');
        Route::patch('/leads/{id}', [LeadsController::class, 'update'])->whereNumber('id');
        Route::post('/leads/{id}/notes', [LeadsController::class, 'addNote'])->whereNumber('id');
        Route::get('/quotations', [QuotationsController::class, 'index']);
        Route::post('/quotations', [QuotationsController::class, 'store']);
        Route::get('/quotations/{id}', [QuotationsController::class, 'show'])->whereNumber('id');
        Route::put('/quotations/{id}', [QuotationsController::class, 'update'])->whereNumber('id');
        Route::delete('/quotations/{id}', [QuotationsController::class, 'destroy'])->whereNumber('id');
        Route::post('/quotations/{id}/send', [QuotationsController::class, 'send'])->whereNumber('id')->middleware('throttle:20,1');
        Route::post('/quotations/{id}/cancel', [QuotationsController::class, 'cancel'])->whereNumber('id');
        Route::post('/quotations/{id}/copy', [QuotationsController::class, 'copy'])->whereNumber('id');
        Route::get('/referrals', [ReferralsController::class, 'index']);
        Route::patch('/referrals/{id}', [ReferralsController::class, 'update'])->whereNumber('id');
        Route::get('/calculators', [CalculatorsController::class, 'show']);
        Route::put('/calculators', [CalculatorsController::class, 'update']);

        // Newsletter and online workshops
        Route::get('/newsletter', [NewsletterController::class, 'index']);
        Route::post('/newsletter', [NewsletterController::class, 'store']);
        Route::get('/newsletter/subscribers', [NewsletterController::class, 'subscribers']);
        Route::get('/newsletter/subscribers/export', [NewsletterController::class, 'export'])->middleware('throttle:10,1');
        Route::delete('/newsletter/subscribers/{id}', [NewsletterController::class, 'deleteSubscriber'])->whereNumber('id');
        Route::get('/newsletter/{id}', [NewsletterController::class, 'show'])->whereNumber('id');
        Route::put('/newsletter/{id}', [NewsletterController::class, 'update'])->whereNumber('id');
        Route::delete('/newsletter/{id}', [NewsletterController::class, 'destroy'])->whereNumber('id');
        Route::post('/newsletter/{id}/test', [NewsletterController::class, 'test'])->whereNumber('id')->middleware('throttle:10,1');
        Route::post('/newsletter/{id}/send', [NewsletterController::class, 'send'])->whereNumber('id');
        Route::post('/newsletter/{id}/unschedule', [NewsletterController::class, 'unschedule'])->whereNumber('id');
        Route::get('/events', [AdminEventsController::class, 'index']);
        Route::post('/events', [AdminEventsController::class, 'store']);
        Route::get('/events/{id}', [AdminEventsController::class, 'show'])->whereNumber('id');
        Route::put('/events/{id}', [AdminEventsController::class, 'update'])->whereNumber('id');
        Route::delete('/events/{id}', [AdminEventsController::class, 'destroy'])->whereNumber('id');
        Route::get('/events/{id}/export', [AdminEventsController::class, 'export'])->whereNumber('id')->middleware('throttle:10,1');

        Route::get('/bookings', [BookingsController::class, 'index']);
        Route::patch('/bookings/{id}', [BookingsController::class, 'update'])->whereNumber('id');
        Route::get('/quiz', [QuizController::class, 'show']);
        Route::put('/quiz', [QuizController::class, 'update']);

        // Product screenshots (product page gallery) and website wording
        Route::get('/products/{id}/gallery', [ProductGalleryController::class, 'show'])->whereNumber('id');
        Route::put('/products/{id}/gallery', [ProductGalleryController::class, 'update'])->whereNumber('id');
        Route::get('/site-texts', [SiteTextsController::class, 'index']);
        Route::put('/site-texts', [SiteTextsController::class, 'update']);
        Route::get('/translations', [TranslationsController::class, 'index']);
        Route::put('/translations', [TranslationsController::class, 'update']);

        Route::get('/media', [MediaController::class, 'index']);
        Route::post('/media', [MediaController::class, 'store'])->middleware('throttle:60,1');
        Route::patch('/media/{media}', [MediaController::class, 'update']);
        Route::delete('/media/{media}', [MediaController::class, 'destroy']);
    });
});
