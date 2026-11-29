<?php

namespace App\Actions\Fortify;

use App\Models\User;
use App\Support\ActivityLogger;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;
use Laravel\Fortify\Contracts\ResetsUserPasswords;

class ResetUserPassword implements ResetsUserPasswords
{
    /** @param array<string, string> $input */
    public function reset(User $user, array $input): void
    {
        Validator::make($input, [
            'password' => ['required', 'string', Password::defaults(), 'confirmed'],
        ])->validate();

        $user->forceFill(['password' => $input['password']])->save();

        // Sign the user out everywhere else after a password reset.
        DB::table('sessions')->where('user_id', $user->getKey())->delete();

        ActivityLogger::log('password_reset', $user, 'Password reset via email link', userId: $user->getKey());
    }
}
