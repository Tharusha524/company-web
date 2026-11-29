<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Super Admin and Administrator must confirm two-factor authentication before using the admin API. */
class RequireTwoFactor
{
    private const ROLES_REQUIRING_2FA = ['super_admin', 'administrator'];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (config('app.admin_require_2fa') && $user && ! $user->hasTwoFactorEnabled() && $user->hasAnyRole(self::ROLES_REQUIRING_2FA)) {
            return response()->json([
                'message' => 'Two-factor authentication must be enabled for your role.',
                'code' => 'two_factor_required',
            ], 403);
        }

        return $next($request);
    }
}
