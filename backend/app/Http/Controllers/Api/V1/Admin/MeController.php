<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The signed-in admin, their roles and permissions (used by the admin SPA to show/hide UI; the server still checks every action). */
class MeController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json(['data' => [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'roles' => $user->getRoleNames()->values(),
            'permissions' => $user->isSuperAdmin()
                ? ['*']
                : $user->getAllPermissions()->pluck('name')->values(),
            'two_factor_enabled' => $user->hasTwoFactorEnabled(),
            'two_factor_required' => (bool) config('app.admin_require_2fa') && $user->hasAnyRole(['super_admin', 'administrator']),
            'last_login_at' => $user->last_login_at?->toIso8601String(),
        ]]);
    }
}
