<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Facades\URL;

class VerifyAdminEmail extends Notification
{
    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $url = URL::temporarySignedRoute(
            'admin.verify-email',
            now()->addHours(24),
            ['user' => $notifiable->id, 'hash' => sha1($notifiable->email)]
        );

        return (new MailMessage)
            ->subject('Confirm your ECar Stations admin email')
            ->line('An administrator created a dashboard account for you.')
            ->action('Confirm email', $url)
            ->line('This link expires in 24 hours.');
    }
}
