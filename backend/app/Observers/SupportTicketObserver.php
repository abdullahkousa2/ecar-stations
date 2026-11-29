<?php

namespace App\Observers;

use App\Models\SupportTicket;
use App\Services\NotificationService;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;

class SupportTicketObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(protected NotificationService $notificationService) {}

    /** A new ticket alerts the support team (and the station's own staff) in the dashboard. */
    public function created(SupportTicket $ticket): void
    {
        $this->notificationService->notifyStaff(
            'tickets.update',
            $ticket->station_id,
            'ticket_created',
            'New support ticket',
            "#{$ticket->id} · {$ticket->subject}",
            ['ticket_id' => $ticket->id],
            $ticket->user
        );
    }

    public function updated(SupportTicket $ticket): void
    {
        if (! $ticket->wasChanged('status')) {
            return;
        }

        $status = str_replace('_', ' ', $ticket->status);

        $this->notificationService->send(
            $ticket->user,
            'ticket_updated',
            'Ticket updated',
            "Your ticket #{$ticket->id} \"{$ticket->subject}\" is now {$status}.",
            ['ticket_id' => $ticket->id]
        );
    }
}
