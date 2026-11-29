<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Redirect;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Lets the website follow redirects for old addresses (e.g. after a slug change).
 * In production Laravel also answers these with a real HTTP 301 before the page loads.
 */
class RedirectLookupController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $path = '/'.ltrim((string) $request->validate(['path' => ['required', 'string', 'max:500']])['path'], '/');
        $path = rtrim($path, '/') ?: '/';

        $redirect = Redirect::where('from_path', $path)->where('is_active', true)->first();
        if (! $redirect) {
            return response()->json(['message' => 'Not found'], 404);
        }

        $redirect->newQuery()->whereKey($redirect->id)->update(['hits' => $redirect->hits + 1, 'last_hit_at' => now()]);

        return response()->json(['data' => ['to' => $redirect->to_path, 'status' => $redirect->status_code]]);
    }
}
