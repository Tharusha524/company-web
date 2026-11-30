<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Portal invitation ("set your password") or a normal password reset for a customer. */
class CustomerSetPassword extends Notification
{
    use Queueable;

    public function __construct(public string $token, public bool $invitation = false) {}

    /** @return array<int, string> */
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $url = rtrim((string) config('app.frontend_url'), '/').'/portal/reset-password?'.http_build_query(['token' => $this->token, 'email' => $notifiable->email]);

        return $this->invitation
            ? (new MailMessage)
                ->subject('Your DIO Solutions customer portal account')
                ->greeting("Hello {$notifiable->name},")
                ->line('An account has been created for you on the DIO Solutions customer portal. There you can see your systems, invoices and documents, ask for support and book training.')
                ->action('Set your password', $url)
                ->line('This link works for 7 days.')
            : (new MailMessage)
                ->subject('Reset your DIO customer portal password')
                ->greeting("Hello {$notifiable->name},")
                ->line('We received a request to reset your password.')
                ->action('Choose a new password', $url)
                ->line('If you did not ask for this, you can ignore this email.');
    }
}
