<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Someone who asked for the email newsletter. Only "subscribed" (confirmed) people receive it. */
class NewsletterSubscriber extends Model
{
    protected $fillable = ['email', 'status', 'token', 'confirmation_sent_at', 'confirmed_at', 'unsubscribed_at', 'ip_address'];

    protected $hidden = ['token', 'ip_address'];

    protected function casts(): array
    {
        return ['confirmation_sent_at' => 'datetime', 'confirmed_at' => 'datetime', 'unsubscribed_at' => 'datetime'];
    }

    public function link(string $action): string
    {
        return rtrim((string) config('app.frontend_url'), '/')."/newsletter/{$action}/{$this->token}";
    }
}
