<?php

namespace App\Notifications;

use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class AdminTwoFactorCode extends Notification
{
    public function __construct(public string $code, public int $minutes) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Your ECar Stations login code')
            ->line("Your verification code is: {$this->code}")
            ->line("It expires in {$this->minutes} minutes.")
            ->line('If you did not try to sign in, change your password immediately.');
    }
}
