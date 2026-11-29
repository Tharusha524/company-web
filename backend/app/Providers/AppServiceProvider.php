<?php

namespace App\Providers;

use App\Models\User;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // Catch mistakes early in development: lazy loading, silently discarded attributes.
        Model::shouldBeStrict(! $this->app->isProduction());

        // Super Admin can do everything; all other users are checked permission by permission.
        Gate::before(fn (User $user) => $user->is_active && $user->isSuperAdmin() ? true : null);

        // Slugs in public URLs: lowercase words separated by single hyphens.
        Route::pattern('slug', '[a-z0-9]+(?:-[a-z0-9]+)*');

        // Public API: 600 requests per minute per IP (mobile carriers share one IP between many visitors; responses are cached).
        RateLimiter::for('public-api', fn (Request $request) => Limit::perMinute(600)->by($request->ip()));

        // Public forms: 5 submissions per 10 minutes per IP, and 3 per hour per email address.
        RateLimiter::for('forms', fn (Request $request) => [
            Limit::perMinutes(10, 5)->by('forms-ip|'.$request->ip()),
            Limit::perHour(3)->by('forms-email|'.mb_strtolower((string) $request->input('email'))),
        ]);

        // Strong admin passwords.
        Password::defaults(fn () => Password::min(12)->letters()->mixedCase()->numbers()->symbols());
    }
}
