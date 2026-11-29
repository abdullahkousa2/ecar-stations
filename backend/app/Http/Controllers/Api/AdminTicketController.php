<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateTicketRequest;
use App\Http\Requests\TicketReplyRequest;
use App\Models\SupportTicket;
use App\Services\SupportTicketService;
use Illuminate\Http\Request;

class AdminTicketController extends Controller
{
    public function __construct(protected SupportTicketService $ticketService) {}

    public function index(Request $request)
    {
        $tickets = SupportTicket::with(['user:id,full_name,phone', 'assignee:id,full_name'])
            ->withCount('replies')
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->when($request->category, fn ($q, $category) => $q->where('category', $category))
            ->when($request->assigned_to, fn ($q, $assignee) => $q->where('assigned_to', $assignee))
            ->when($request->boolean('mine'), fn ($q) => $q->where('assigned_to', $request->user()->id))
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        return successResponse('Tickets.', ['tickets' => $tickets]);
    }

    public function show(SupportTicket $ticket)
    {
        $ticket->load([
            'user:id,full_name,phone,email',
            'assignee:id,full_name',
            'station:id,name',
            'chargingSession',
            'replies.user:id,full_name',
        ]);

        return successResponse('Ticket.', ['ticket' => $ticket]);
    }

    public function update(UpdateTicketRequest $request, SupportTicket $ticket)
    {
        $ticket = $this->ticketService->update($ticket, $request->validated());

        return successResponse('Ticket updated.', ['ticket' => $ticket->load('assignee:id,full_name')]);
    }

    public function reply(TicketReplyRequest $request, SupportTicket $ticket)
    {
        $reply = $this->ticketService->reply($request->user(), $ticket, $request->message, true);

        return successResponse('Reply sent.', ['reply' => $reply], 201);
    }
}
