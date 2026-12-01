<?php

use App\Http\Middleware\EnsureCustomerIsActive;
use App\Http\Middleware\EnsureUserIsActive;
use App\Http\Middleware\RequireTwoFactor;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\SetLocaleFromRequest;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        apiPrefix: 'api/v1',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        // Public website pages, sitemap and robots.txt: no session, no cookies (registered last,
        // so the catch-all page route never hides the api/ or install routes).
        then: function () {
            \Illuminate\Support\Facades\Route::group([], base_path('routes/site.php'));
        },
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // First-party SPA authentication with Sanctum session cookies (no long-lived tokens in
        // the browser). Applied ONLY to the admin API and form submissions via the "stateful"
        // alias — public content requests stay stateless: no session, no cookies, no DB writes.
        // Security headers on every response (pages, API, files).
        $middleware->append(SecurityHeaders::class);

        $middleware->alias([
            'stateful' => EnsureFrontendRequestsAreStateful::class,
            'active' => EnsureUserIsActive::class,
            '2fa.required' => RequireTwoFactor::class,
            'locale' => SetLocaleFromRequest::class,
            'customer.active' => EnsureCustomerIsActive::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
