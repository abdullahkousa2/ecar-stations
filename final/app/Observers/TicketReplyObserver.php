<?php

namespace App\Observers;

use App\Models\TicketReply;
use App\Services\NotificationService;
use Illuminate\Contracts\Events\ShouldHandleEventsAfterCommit;
use Illuminate\Support\Str;

class TicketReplyObserver implements ShouldHandleEventsAfterCommit
{
    public function __construct(protected NotificationService $notificationService) {}

    public function created(TicketReply $reply): void
    {
        $ticket = $reply->ticket;

        // A driver answered: tell the assigned agent, or the whole support team if nobody owns it yet.
        if (! $reply->is_staff) {
            $title = 'Driver replied';
            $body = "#{$ticket->id} · ".Str::limit($reply->message, 100);
            $data = ['ticket_id' => $ticket->id];

            if ($ticket->assignee && $ticket->assignee->status === 'active') {
                $this->notificationService->send($ticket->assignee, 'ticket_reply', $title, $body, $data);
            } else {
                $this->notificationService->notifyStaff('tickets.update', $ticket->station_id, 'ticket_reply', $title, $body, $data);
            }

            return;
        }

        $this->notificationService->send(
            $ticket->user,
            'ticket_updated',
            'New reply on your ticket',
            "Support replied to ticket #{$ticket->id}: ".Str::limit($reply->message, 100),
            ['ticket_id' => $ticket->id]
        );
    }
}
