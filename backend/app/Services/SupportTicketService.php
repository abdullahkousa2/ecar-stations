<?php

namespace App\Services;

use App\Models\ChargingSession;
use App\Models\SupportTicket;
use App\Models\TicketReply;
use App\Models\User;

class SupportTicketService
{
    public function create(User $user, array $data): SupportTicket
    {
        if (! empty($data['charging_session_id'])) {
            $session = ChargingSession::findOrFail($data['charging_session_id']);
            abort_if($session->user_id !== $user->id, 403, 'This charging session does not belong to you.');

            $data['station_id'] ??= $session->station_id;
        }

        return SupportTicket::create([
            ...$data,
            'user_id' => $user->id,
            'status' => 'open',
        ]);
    }

    public function reply(User $author, SupportTicket $ticket, string $message, bool $isStaff): TicketReply
    {
        abort_if($ticket->status === 'closed', 422, 'This ticket is closed.');

        return $ticket->replies()->create([
            'user_id' => $author->id,
            'message' => $message,
            'is_staff' => $isStaff,
        ]);
    }

    public function update(SupportTicket $ticket, array $data): SupportTicket
    {
        if (! empty($data['assigned_to'])) {
            $assignee = User::findOrFail($data['assigned_to']);
            abort_if(! $assignee->hasAnyRole(['super-admin', 'support-staff']), 422, 'Tickets can only be assigned to support staff.');
        }

        if (isset($data['status'])) {
            $data['closed_at'] = $data['status'] === 'closed' ? ($ticket->closed_at ?? now()) : null;
        }

        $ticket->update($data);

        return $ticket;
    }
}
