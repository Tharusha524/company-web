<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/** A customer account switched off by staff is signed out on its next request. */
class EnsureCustomerIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $customer = Auth::guard('customer')->user();
        if ($customer && ! $customer->is_active) {
            Auth::guard('customer')->logout();

            return response()->json(['message' => 'Your portal account is switched off. Please contact DIO Solutions.'], 403);
        }

        return $next($request);
    }
}
