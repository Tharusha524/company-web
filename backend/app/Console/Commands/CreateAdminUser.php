<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;
use Spatie\Permission\Models\Role;

/**
 * Creates an admin account with a password typed by the operator.
 * There are no default passwords anywhere in the project.
 */
class CreateAdminUser extends Command
{
    protected $signature = 'app:create-admin {email} {--name=} {--role=super_admin}';

    protected $description = 'Create an admin user (asks for a strong password)';

    public function handle(): int
    {
        $email = strtolower(trim($this->argument('email')));
        $name = $this->option('name') ?: $this->ask('Full name');
        $role = $this->option('role');

        if (! Role::where('name', $role)->exists()) {
            $this->error("Role '{$role}' does not exist. Run: php artisan db:seed --class=RolesAndPermissionsSeeder");

            return self::FAILURE;
        }

        $password = $this->secret('Password (min 12 chars, upper, lower, number, symbol)');
        $confirm = $this->secret('Confirm password');

        $validator = Validator::make(
            ['email' => $email, 'name' => $name, 'password' => $password, 'password_confirmation' => $confirm],
            [
                'email' => ['required', 'email', 'max:191', 'unique:users,email'],
                'name' => ['required', 'string', 'max:150'],
                'password' => ['required', 'confirmed', Password::defaults()],
            ],
        );

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $user = User::create(['name' => $name, 'email' => $email, 'password' => $password]);
        $user->assignRole($role);

        $this->info("Admin user {$email} created with role {$role}.");

        return self::SUCCESS;
    }
}
