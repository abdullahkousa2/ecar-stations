<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\SendNotificationRequest;
use App\Models\User;
use App\Services\NotificationService;

class AdminNotificationController extends Controller
{
    public function __construct(protected NotificationService $notificationService) {}

    public function store(SendNotificationRequest $request)
    {
        $recipients = $request->target === 'all'
            ? User::role('ev-user')->where('status', 'active')
            : User::whereIn('id', $request->user_ids);

        $count = 0;

        $recipients->chunkById(100, function ($users) use ($request, &$count) {
            foreach ($users as $user) {
                $this->notificationService->send($user, 'system_announcement', $request->title, $request->body);
                $count++;
            }
        });

        return successResponse("Notification sent to {$count} user(s).", ['recipients' => $count], 201);
    }
}
