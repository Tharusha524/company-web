<?php

namespace App\Providers;

use App\Actions\Fortify\ResetUserPassword;
use App\Actions\Fortify\UpdateUserPassword;
use App\Models\User;
use App\Support\ActivityLogger;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Laravel\Fortify\Events\TwoFactorAuthenticationConfirmed;
use Laravel\Fortify\Events\TwoFactorAuthenticationDisabled;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::updateUserPasswordsUsing(UpdateUserPassword::class);

        // Deactivated accounts cannot sign in. The error message is the same as a
        // wrong password so attackers cannot discover which accounts exist.
        Fortify::authenticateUsing(function (Request $request): ?User {
            $user = User::where('email', Str::lower((string) $request->input('email')))->first();

            if ($user && $user->is_active && Hash::check((string) $request->input('password'), $user->password)) {
                return $user;
            }

            return null;
        });

        // Password reset links point to the admin SPA, not a Laravel view.
        ResetPassword::createUrlUsing(fn (User $user, string $token) => rtrim(config('app.frontend_url'), '/')
            .'/admin/reset-password?token='.urlencode($token).'&email='.urlencode($user->email));

        $this->configureRateLimiting();
        $this->configureAuditLog();
    }

    private function configureRateLimiting(): void
    {
        // 5 attempts per minute per email+IP, and 30 per hour per IP (slows down password spraying).
        RateLimiter::for('login', function (Request $request) {
            $key = Str::transliterate(Str::lower((string) $request->input(Fortify::username())).'|'.$request->ip());

            return [
                Limit::perMinute(5)->by($key),
                Limit::perHour(30)->by('login-ip|'.$request->ip()),
            ];
        });

        RateLimiter::for('two-factor', fn (Request $request) => Limit::perMinute(5)->by((string) $request->session()->get('login.id')));
    }

    private function configureAuditLog(): void
    {
        Event::listen(Login::class, function (Login $event): void {
            if ($event->user instanceof User) {
                $event->user->forceFill(['last_login_at' => now(), 'last_login_ip' => request()->ip()])->saveQuietly();
                ActivityLogger::log('login', $event->user, 'Signed in', userId: $event->user->getKey());
            }
        });

        Event::listen(Failed::class, function (Failed $event): void {
            ActivityLogger::log('login_failed', null, 'Failed sign-in attempt', [
                'email' => Str::lower((string) ($event->credentials['email'] ?? '')),
            ], userId: $event->user?->getAuthIdentifier());
        });

        Event::listen(TwoFactorAuthenticationConfirmed::class, function (TwoFactorAuthenticationConfirmed $event): void {
            ActivityLogger::log('two_factor_enabled', $event->user, 'Two-factor authentication enabled', userId: $event->user->getKey());
        });

        Event::listen(TwoFactorAuthenticationDisabled::class, function (TwoFactorAuthenticationDisabled $event): void {
            ActivityLogger::log('two_factor_disabled', $event->user, 'Two-factor authentication disabled', userId: $event->user->getKey());
        });

        Event::listen(Logout::class, function (Logout $event): void {
            if ($event->user instanceof User) {
                ActivityLogger::log('logout', $event->user, 'Signed out', userId: $event->user->getKey());
            }
        });
    }
}
