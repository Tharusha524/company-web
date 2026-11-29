<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Public API language: ?lang=en|si|ta (English at launch; Sinhala and Tamil later).
 * Missing translations fall back to English automatically.
 */
class SetLocaleFromRequest
{
    public const SUPPORTED = ['en', 'si', 'ta'];

    public function handle(Request $request, Closure $next): Response
    {
        $lang = $request->query('lang');
        $locale = is_string($lang) && in_array($lang, self::SUPPORTED, true) ? $lang : 'en';

        app()->setLocale($locale);

        $response = $next($request);
        $response->headers->set('Content-Language', $locale);

        return $response;
    }
}
