<?php

use App\Http\Middleware\EnsureCustomerIsActive;
use App\Http\Middleware\EnsureUserIsActive;
use App\Http\Middleware\RequireTwoFactor;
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
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // First-party SPA authentication with Sanctum session cookies (no long-lived tokens in
        // the browser). Applied ONLY to the admin API and form submissions via the "stateful"
        // alias — public content requests stay stateless: no session, no cookies, no DB writes.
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
