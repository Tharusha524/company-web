<?php

namespace App\Models;

use App\Notifications\CustomerSetPassword;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

/** A customer company's portal login (separate from staff users; created by staff only). */
class Customer extends Authenticatable
{
    use Notifiable;

    protected $fillable = ['company', 'name', 'email', 'phone', 'password', 'is_active', 'notes'];

    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'is_active' => 'boolean',
            'last_login_at' => 'datetime',
        ];
    }

    public function systems(): HasMany
    {
        return $this->hasMany(CustomerSystem::class)->orderBy('name');
    }

    public function documents(): HasMany
    {
        return $this->hasMany(CustomerDocument::class)->latest();
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class)->latest();
    }

    public function tickets(): HasMany
    {
        return $this->hasMany(Ticket::class)->latest('last_reply_at');
    }

    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class)->latest('starts_at');
    }

    /** Password links (invitation and "forgot password") open the portal, not the admin. */
    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new CustomerSetPassword($token, invitation: $this->password === null));
    }
}
