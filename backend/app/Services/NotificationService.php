<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserNotification;

class NotificationService
{
    public function __construct(protected FcmService $fcmService) {}

    public function send(User $user, string $type, string $title, string $body, array $data = []): UserNotification
    {
        $notification = UserNotification::create([
            'user_id' => $user->id,
            'type' => $type,
            'title' => $title,
            'body' => $body,
            'data' => $data,
        ]);

        $this->fcmService->send(
            $user->deviceTokens()->pluck('token')->all(),
            $title,
            $body,
            ['type' => $type, 'notification_id' => $notification->id] + $data
        );

        return $notification;
    }

    /**
     * Notify every active staff member holding $permission who can see $stationId
     * (network-wide staff, plus staff tied to that station). Used for dashboard alerts.
     */
    public function notifyStaff(string $permission, ?int $stationId, string $type, string $title, string $body, array $data = [], ?User $except = null): int
    {
        $staff = User::permission($permission)
            ->where('status', 'active')
            ->when($except, fn ($q) => $q->whereKeyNot($except->id))
            ->where(fn ($q) => $q->whereNull('station_id')->when($stationId, fn ($q) => $q->orWhere('station_id', $stationId)))
            ->get();

        foreach ($staff as $member) {
            $this->send($member, $type, $title, $body, $data);
        }

        return $staff->count();
    }
}
