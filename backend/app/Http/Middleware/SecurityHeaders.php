<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Browser security headers on every response: no content sniffing, no framing by other
 * sites (clickjacking), limited referrer data, no camera/microphone/location access,
 * HTTPS-only in production, and a Content Security Policy for web pages.
 */
class SecurityHeaders
{
    /** Sources the website really uses (YouTube/Vimeo videos, PayHere checkout). */
    private const CSP = [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline'",           // animation libraries set inline styles
        "img-src 'self' data: blob:",
        "font-src 'self' data:",
        "connect-src 'self'",
        'frame-src https://www.youtube-nocookie.com https://player.vimeo.com',
        "form-action 'self' https://www.payhere.lk https://sandbox.payhere.lk",
        "frame-ancestors 'self'",
        "base-uri 'self'",
        "object-src 'none'",
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $h = $response->headers;

        $h->set('X-Content-Type-Options', 'nosniff');
        $h->set('X-Frame-Options', 'SAMEORIGIN');
        $h->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $h->set('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(), payment=(self "https://www.payhere.lk" "https://sandbox.payhere.lk")');
        $h->set('Cross-Origin-Opener-Policy', 'same-origin');

        if ($request->isSecure() && app()->isProduction()) {
            $h->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }
        if (str_contains((string) $h->get('Content-Type'), 'text/html') && ! $h->has('Content-Security-Policy')) {
            $h->set('Content-Security-Policy', implode('; ', self::CSP));
        }

        return $response;
    }
}
