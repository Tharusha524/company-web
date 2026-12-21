<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\ActivityLogger;
use App\Support\ContentCache;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\View\View;

/**
 * Setup & update page for hosting without a terminal (CyberPanel):
 * runs database updates, creates the first admin, and shows a health check.
 * Exists only while DEPLOY_TOKEN is set in .env, and needs that token in the address.
 */
class InstallController extends Controller
{
    private function authorizeToken(Request $request): void
    {
        $token = (string) config('app.deploy_token');
        $given = (string) $request->input('token', $request->query('token', ''));
        abort_if($token === '' || strlen($token) < 32 || ! hash_equals($token, $given), 404);
    }

    public function show(Request $request): View
    {
        $this->authorizeToken($request);

        return view('install', ['token' => $request->query('token'), 'checks' => $this->checks(), 'result' => session('install_result')]);
    }

    public function run(Request $request): View
    {
        $this->authorizeToken($request);
        $key = 'install:'.$request->ip();
        abort_if(RateLimiter::tooManyAttempts($key, 10), 429, 'Please wait a minute.');
        RateLimiter::hit($key, 60);
        @set_time_limit(300);

        $action = $request->validate(['action' => ['required', 'in:update,admin']])['action'];
        $lines = [];

        if ($action === 'update') {
            foreach ([
                ['migrate', ['--force' => true]],
                ['db:seed', ['--force' => true]],      // seeders only add what is missing; admin edits are kept
                ['optimize:clear', []],
                ['storage:link', []],
                ['config:cache', []],
                ['route:cache', []],
                ['view:cache', []],
            ] as [$command, $args]) {
                try {
                    $code = Artisan::call($command, $args);
                    $lines[] = ($code === 0 ? '✔ ' : '✘ ').$command.': '.trim(Str::limit(Artisan::output(), 400));
                } catch (\Throwable $e) {
                    $lines[] = "✘ {$command}: ".$e->getMessage();
                }
            }
            ContentCache::flush();
            ActivityLogger::log('site_updated', null, 'Database and caches updated from the setup page');
        }

        if ($action === 'admin') {
            $data = $request->validate(['name' => ['required', 'string', 'max:150'], 'email' => ['required', 'email', 'max:191']]);
            if (User::role(User::ROLE_SUPER_ADMIN)->exists()) {
                $lines[] = '✘ A super admin already exists. Add more people in Admin → Users & roles.';
            } else {
                $user = User::create(['name' => strip_tags($data['name']), 'email' => mb_strtolower($data['email']), 'password' => Str::random(48)]);
                $user->assignRole(User::ROLE_SUPER_ADMIN);
                $token = Password::broker()->createToken($user);
                $link = rtrim((string) config('app.url'), '/').'/admin/reset-password?'.http_build_query(['token' => $token, 'email' => $user->email]);
                try {
                    Password::broker()->sendResetLink(['email' => $user->email]);
                    $lines[] = "✔ Super admin created. A link to set the password was emailed to {$user->email}.";
                } catch (\Throwable) {
                    $lines[] = '✔ Super admin created, but the email could not be sent (check MAIL settings in .env).';
                }
                $lines[] = "If the email does not arrive, open this link once to set the password: {$link}";
                ActivityLogger::log('first_admin_created', $user, 'First super admin created from the setup page');
            }
        }

        // Shown straight away (the update clears caches, which would also clear a redirect's message).
        return view('install', ['token' => $request->input('token'), 'checks' => $this->checks(), 'result' => $lines]);
    }

    /** @return array<int, array{label: string, ok: bool, detail: string}> */
    private function checks(): array
    {
        $ext = fn (string $e) => extension_loaded($e);
        $checks = [
            ['label' => 'PHP version 8.4 or newer', 'ok' => version_compare(PHP_VERSION, '8.4.0', '>='), 'detail' => PHP_VERSION],
        ];
        foreach (['pdo_mysql', 'mbstring', 'openssl', 'fileinfo', 'curl', 'zip', 'zlib'] as $e) {
            $checks[] = ['label' => "PHP extension: {$e}", 'ok' => $ext($e), 'detail' => $ext($e) ? 'installed' : 'missing — enable it in CyberPanel → PHP → Edit PHP Configs'];
        }
        $checks[] = ['label' => 'Image processing (gd or imagick)', 'ok' => $ext('gd') || $ext('imagick'), 'detail' => $ext('imagick') ? 'imagick' : ($ext('gd') ? 'gd' : 'missing')];

        try {
            DB::connection()->getPdo();
            $pending = count(array_diff(
                array_map(fn ($f) => pathinfo($f, PATHINFO_FILENAME), glob(database_path('migrations/*.php')) ?: []),
                DB::table('migrations')->pluck('migration')->all(),
            ));
            $checks[] = ['label' => 'Database connection', 'ok' => true, 'detail' => DB::connection()->getDatabaseName()];
            $checks[] = ['label' => 'Database is up to date', 'ok' => $pending === 0, 'detail' => $pending === 0 ? 'yes' : "{$pending} update(s) waiting — press “Update database”"];
            $checks[] = ['label' => 'Super admin account', 'ok' => User::role(User::ROLE_SUPER_ADMIN)->exists(), 'detail' => User::role(User::ROLE_SUPER_ADMIN)->exists() ? 'exists' : 'not yet — create it below'];
        } catch (\Throwable $e) {
            $checks[] = ['label' => 'Database connection', 'ok' => false, 'detail' => 'cannot connect — check DB_ settings in .env ('.Str::limit($e->getMessage(), 120).')'];
        }

        $checks[] = ['label' => 'Storage folder is writable', 'ok' => is_writable(storage_path('app')) && is_writable(storage_path('logs')), 'detail' => storage_path()];
        $checks[] = ['label' => 'Public files link (/storage)', 'ok' => file_exists(public_path('storage')), 'detail' => file_exists(public_path('storage')) ? 'ok' : 'press “Update database” to create it'];
        $checks[] = ['label' => 'Website files installed', 'ok' => is_file((string) config('app.spa_shell')), 'detail' => is_file((string) config('app.spa_shell')) ? 'ok' : 'resources/spa/index.html is missing'];
        $last = Cache::get('cron:last-run');
        $checks[] = ['label' => 'Cron job is running', 'ok' => $last && now()->diffInMinutes($last) < 5, 'detail' => $last ? 'last run '.\Carbon\Carbon::parse($last)->diffForHumans() : 'never — add the cron job in CyberPanel'];
        $checks[] = ['label' => 'Debug mode is off', 'ok' => ! config('app.debug'), 'detail' => config('app.debug') ? 'set APP_DEBUG=false in .env' : 'ok'];
        $checks[] = ['label' => 'Email sending', 'ok' => ! in_array(config('mail.default'), ['log', 'array'], true), 'detail' => 'mailer: '.config('mail.default')];
        $ai = app(\App\Services\Ai\AiClient::class);
        $checks[] = ['label' => 'Optional: AI key (Gemini or Claude)', 'ok' => $ai->isConfigured(), 'detail' => $ai->label() ?? 'not set (free FAQ mode)'];
        $wa = app(\App\Services\WhatsApp\WhatsAppCloud::class)->isConfigured();
        $google = \App\Services\Reviews\GoogleReviews::isConfigured();
        $checks[] = ['label' => 'Optional: Google star rating', 'ok' => $google, 'detail' => $google ? 'keys are set' : 'not set'];
        $checks[] = ['label' => 'Optional: WhatsApp bot', 'ok' => $wa, 'detail' => $wa ? 'connected — webhook: '.url('/api/v1/whatsapp/webhook') : 'not set'];
        $checks[] = ['label' => 'Optional: PayHere payments', 'ok' => filled(config('services.payhere.merchant_id')), 'detail' => filled(config('services.payhere.merchant_id')) ? (config('services.payhere.sandbox') ? 'connected (TEST mode)' : 'connected (live)') : 'not set'];
        $checks[] = ['label' => 'Optional: SMS alerts', 'ok' => config('services.sms.driver') === 'notifylk', 'detail' => config('services.sms.driver') === 'notifylk' ? 'Notify.lk' : 'not set'];

        return $checks;
    }
}
