<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreDeviceTokenRequest;
use App\Models\DeviceToken;
use App\Models\UserNotification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request)
    {
        $notifications = $request->user()->userNotifications()->latest('id')->paginate(20);

        return successResponse('Notifications.', [
            'unread_count' => $request->user()->userNotifications()->whereNull('read_at')->count(),
            'notifications' => $notifications,
        ]);
    }

    public function markRead(Request $request, UserNotification $notification)
    {
        abort_if($notification->user_id !== $request->user()->id, 404, 'Resource not found.');

        if (! $notification->read_at) {
            $notification->update(['read_at' => now()]);
        }

        return successResponse('Notification marked as read.', ['notification' => $notification]);
    }

    public function markAllRead(Request $request)
    {
        $updated = $request->user()->userNotifications()->whereNull('read_at')->update(['read_at' => now()]);

        return successResponse("{$updated} notification(s) marked as read.");
    }

    public function storeToken(StoreDeviceTokenRequest $request)
    {
        $deviceToken = DeviceToken::updateOrCreate(
            ['token' => $request->token],
            [
                'user_id' => $request->user()->id,
                'platform' => $request->platform,
                'last_used_at' => now(),
            ]
        );

        return successResponse('Device token registered.', ['device_token' => $deviceToken]);
    }

    public function destroyToken(Request $request)
    {
        $request->validate(['token' => ['required', 'string']]);

        $request->user()->deviceTokens()->where('token', $request->token)->delete();

        return successResponse('Device token removed.');
    }
}
