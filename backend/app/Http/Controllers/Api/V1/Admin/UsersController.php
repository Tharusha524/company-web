<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\ActivityLogger;
use App\Support\Permissions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Admin accounts. Protections against privilege escalation:
 *  - only a Super Admin may grant the Super Admin role or edit a Super Admin;
 *  - nobody can change their own role or deactivate themselves;
 *  - new users get a "set your password" email link — there are no default passwords;
 *  - users are deactivated, never deleted, so the activity log keeps its history.
 */
class UsersController extends Controller
{
    public function index(): JsonResponse
    {
        Gate::authorize('users.manage');

        return response()->json([
            'data' => User::with('roles:id,name')->orderBy('name')->get()->map(fn (User $u) => $this->present($u)),
            'roles' => collect(Permissions::roles())->map(fn ($perms, $role) => ['name' => $role, 'permissions' => $perms])->values(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('users.manage');

        $data = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:191', 'unique:users,email'],
            'role' => ['required', Rule::in(array_keys(Permissions::roles()))],
        ]);
        $this->guardRole($request, $data['role']);

        $user = DB::transaction(function () use ($data) {
            // Random password nobody knows; the person chooses their own via the emailed link.
            $user = User::create(['name' => strip_tags($data['name']), 'email' => Str::lower($data['email']), 'password' => Str::password(40)]);
            $user->assignRole($data['role']);

            return $user;
        });

        Password::broker()->sendResetLink(['email' => $user->email]);
        ActivityLogger::log('user_created', $user, "Admin user {$user->email} created with role {$data['role']}");

        return response()->json(['data' => $this->present($user->fresh('roles'))], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        Gate::authorize('users.manage');
        $target = User::findOrFail($id);
        $me = $request->user();

        if ($target->isSuperAdmin() && ! $me->isSuperAdmin()) {
            abort(403, 'Only a Super Admin can change a Super Admin account.');
        }

        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:150'],
            'role' => ['sometimes', Rule::in(array_keys(Permissions::roles()))],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if ($target->is($me) && (isset($data['role']) || (isset($data['is_active']) && ! $data['is_active']))) {
            abort(403, 'You cannot change your own role or deactivate your own account.');
        }
        if (isset($data['role'])) {
            $this->guardRole($request, $data['role']);
        }

        DB::transaction(function () use ($target, $data) {
            if (isset($data['name'])) {
                $target->name = strip_tags($data['name']);
            }
            if (isset($data['is_active'])) {
                $target->is_active = $data['is_active'];
                if (! $data['is_active']) {
                    DB::table('sessions')->where('user_id', $target->id)->delete(); // sign out everywhere now
                }
            }
            $target->save();
            if (isset($data['role'])) {
                $target->syncRoles([$data['role']]);
            }
        });

        ActivityLogger::log(isset($data['role']) ? 'role_changed' : 'user_updated', $target, "Admin user {$target->email} updated", $data);

        return response()->json(['data' => $this->present($target->fresh('roles'))]);
    }

    /** Lost phone: remove a user's two-factor setup so they can set it up again (Super Admin only). */
    public function resetTwoFactor(Request $request, int $id): JsonResponse
    {
        Gate::authorize('roles.manage');
        $target = User::findOrFail($id);

        $target->forceFill(['two_factor_secret' => null, 'two_factor_recovery_codes' => null, 'two_factor_confirmed_at' => null])->save();
        DB::table('sessions')->where('user_id', $target->id)->delete();
        ActivityLogger::log('two_factor_reset', $target, "Two-factor authentication reset for {$target->email}");

        return response()->json(['data' => $this->present($target->fresh('roles'))]);
    }

    public function sendPasswordLink(int $id): JsonResponse
    {
        Gate::authorize('users.manage');
        $target = User::findOrFail($id);
        Password::broker()->sendResetLink(['email' => $target->email]);
        ActivityLogger::log('password_link_sent', $target, "Password link sent to {$target->email}");

        return response()->json(['message' => 'A password link has been emailed.']);
    }

    private function guardRole(Request $request, string $role): void
    {
        if ($role === User::ROLE_SUPER_ADMIN && ! $request->user()->isSuperAdmin()) {
            abort(403, 'Only a Super Admin can grant the Super Admin role.');
        }
    }

    /** @return array<string, mixed> */
    private function present(User $u): array
    {
        return [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'role' => $u->roles->first()?->name,
            'is_active' => $u->is_active,
            'two_factor_enabled' => $u->hasTwoFactorEnabled(),
            'last_login_at' => $u->last_login_at?->toIso8601String(),
            'created_at' => $u->created_at?->toIso8601String(),
        ];
    }
}
