<?php

namespace App\Services;

use App\Models\DeviceToken;
use Google\Auth\Credentials\ServiceAccountCredentials;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class FcmService
{
    protected const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

    protected const CACHE_KEY = 'fcm_access_token';

    public function send(array $tokens, string $title, string $body, array $data = []): void
    {
        if (empty($tokens)) {
            return;
        }

        $credentialsPath = base_path(config('services.firebase.credentials'));

        if (! is_file($credentialsPath)) {
            Log::warning('FCM skipped: service account file not found.', ['title' => $title]);

            return;
        }

        try {
            $accessToken = $this->accessToken($credentialsPath);
        } catch (Throwable $e) {
            Log::error('FCM authentication failed.', ['error' => $e->getMessage()]);

            return;
        }

        $url = 'https://fcm.googleapis.com/v1/projects/'.config('services.firebase.project_id').'/messages:send';

        $data = array_map(fn ($value) => is_array($value) ? json_encode($value) : (string) $value, $data);

        foreach ($tokens as $token) {
            $message = [
                'token' => $token,
                'notification' => ['title' => $title, 'body' => $body],
            ];

            if (! empty($data)) {
                $message['data'] = $data;
            }

            try {
                $response = Http::withToken($accessToken)->timeout(10)->post($url, ['message' => $message]);
            } catch (Throwable $e) {
                Log::error('FCM request failed.', ['error' => $e->getMessage()]);

                continue;
            }

            if ($response->successful()) {
                continue;
            }

            $errorCode = collect($response->json('error.details', []))->pluck('errorCode')->filter()->first();

            if ($errorCode === 'UNREGISTERED' || str_contains((string) $response->json('error.message'), 'registration token')) {
                DeviceToken::where('token', $token)->delete();

                continue;
            }

            if ($response->status() === 401 && $errorCode !== 'THIRD_PARTY_AUTH_ERROR') {
                Cache::forget(self::CACHE_KEY);
            }

            Log::error('FCM send failed.', ['status' => $response->status(), 'error' => $response->json('error.message')]);
        }
    }

    protected function accessToken(string $credentialsPath): string
    {
        return Cache::remember(self::CACHE_KEY, now()->addMinutes(50), function () use ($credentialsPath) {
            $credentials = new ServiceAccountCredentials(
                self::SCOPE,
                json_decode(file_get_contents($credentialsPath), true)
            );

            return $credentials->fetchAuthToken()['access_token'];
        });
    }
}
