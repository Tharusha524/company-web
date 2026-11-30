<?php

namespace App\Http\Controllers\Api\V1\Portal;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;

/** Customer portal sign-in. Accounts are created by DIO staff only — there is no sign-up. */
class PortalAuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:191'],
            'password' => ['required', 'string', 'max:200'],
            'remember' => ['boolean'],
        ]);
        $key = 'portal-login:'.mb_strtolower($data['email']).'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages(['email' => 'Too many attempts. Please wait '.RateLimiter::availableIn($key).' seconds.']);
        }

        $ok = Auth::guard('customer')->attempt(
            ['email' => mb_strtolower($data['email']), 'password' => $data['password'], 'is_active' => true],
            (bool) ($data['remember'] ?? false),
        );
        if (! $ok) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['email' => 'The email or password is not correct.']);
        }

        RateLimiter::clear($key);
        $request->session()->regenerate();
        $customer = Auth::guard('customer')->user();
        $customer->forceFill(['last_login_at' => now()])->save();

        return $this->me($request);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('customer')->logout();
        $request->session()->regenerateToken();

        return response()->json(null, 204);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var Customer $c */
        $c = Auth::guard('customer')->user();

        return response()->json(['data' => ['id' => $c->id, 'name' => $c->name, 'company' => $c->company, 'email' => $c->email, 'phone' => $c->phone]]);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => ['required', 'email', 'max:191']]);
        $customer = Customer::where('email', mb_strtolower($data['email']))->where('is_active', true)->first();
        if ($customer) {
            Password::broker('customers')->sendResetLink(['email' => $customer->email]);
        }

        // Same answer either way, so nobody can find out which emails have accounts.
        return response()->json(['message' => 'If this email has a portal account, we have sent a link to set a new password.']);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'confirmed', PasswordRule::min(10)->letters()->numbers()],
        ]);

        $status = Password::broker('customers')->reset($data, function (Customer $customer, string $password) {
            $customer->forceFill(['password' => $password])->setRememberToken(null);
            $customer->save();
            event(new PasswordReset($customer));
        });

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['email' => 'This link has expired or was already used. Please ask for a new one.']);
        }

        return response()->json(['message' => 'Your password is set. You can sign in now.']);
    }

    public function changePassword(Request $request): JsonResponse
    {
        /** @var Customer $c */
        $c = Auth::guard('customer')->user();
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'confirmed', PasswordRule::min(10)->letters()->numbers()],
        ]);
        if (! Hash::check($data['current_password'], (string) $c->password)) {
            throw ValidationException::withMessages(['current_password' => 'The current password is not correct.']);
        }
        $c->update(['password' => $data['password']]);

        return response()->json(['message' => 'Password changed.']);
    }
}
