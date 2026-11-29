<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTicketRequest;
use App\Http\Requests\TicketReplyRequest;
use App\Models\SupportTicket;
use App\Services\SupportTicketService;
use Illuminate\Http\Request;

class TicketController extends Controller
{
    public function __construct(protected SupportTicketService $ticketService) {}

    public function index(Request $request)
    {
        $tickets = SupportTicket::where('user_id', $request->user()->id)
            ->withCount('replies')
            ->when($request->status, fn ($q, $status) => $q->where('status', $status))
            ->latest('id')
            ->paginate(15)
            ->withQueryString();

        return successResponse('Tickets.', ['tickets' => $tickets]);
    }

    public function store(StoreTicketRequest $request)
    {
        $ticket = $this->ticketService->create($request->user(), $request->validated());

        return successResponse('Ticket created.', ['ticket' => $ticket->fresh()], 201);
    }

    public function show(Request $request, SupportTicket $ticket)
    {
        abort_if($ticket->user_id !== $request->user()->id, 404, 'Resource not found.');

        $ticket->load(['station:id,name', 'replies.user:id,full_name']);

        return successResponse('Ticket.', ['ticket' => $ticket]);
    }

    public function reply(TicketReplyRequest $request, SupportTicket $ticket)
    {
        abort_if($ticket->user_id !== $request->user()->id, 404, 'Resource not found.');

        $reply = $this->ticketService->reply($request->user(), $ticket, $request->message, false);

        return successResponse('Reply sent.', ['reply' => $reply], 201);
    }
}
