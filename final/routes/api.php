<?php
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AdminAuthController;
use App\Http\Controllers\Api\AdminUserController;
use App\Http\Controllers\Api\VehicleController;
use App\Http\Controllers\Api\ReservationController;
use App\Http\Controllers\Api\ChargingSessionController;
use App\Http\Controllers\Api\WalletController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\StripeWebhookController;
use App\Http\Controllers\Api\StationController;
use App\Http\Controllers\Api\AdminStationController;
use App\Http\Controllers\Api\AdminChargerController;
use App\Http\Controllers\Api\AdminPricingController;
use App\Http\Controllers\Api\AdminReservationController;
use App\Http\Controllers\Api\AdminChargingSessionController;
use App\Http\Controllers\Api\AdminEvUserController;
use App\Http\Controllers\Api\AdminRoleController;
use App\Http\Controllers\Api\AdminPaymentController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\AdminNotificationController;
use App\Http\Controllers\Api\TicketController;
use App\Http\Controllers\Api\AdminTicketController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\FavoriteController;
use App\Http\Controllers\Api\AdminReviewController;
use App\Http\Controllers\Api\AdminReportController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\AdminWalletController;
use App\Http\Controllers\Api\AdminConnectorController;
use App\Http\Controllers\Api\ConnectorController;
use Illuminate\Support\Facades\Route;



Route::prefix('v1/auth')->group(function () {
    Route::post('register', [AuthController::class, 'register']);
    Route::post('verify-otp', [AuthController::class, 'verifyOtp']);
    Route::post('resend-otp', [AuthController::class, 'resendOtp']);
    Route::post('login', [AuthController::class, 'login']);
    Route::post('forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('reset-password', [AuthController::class, 'resetPassword']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('logout', [AuthController::class, 'logout']);
        Route::get('me', [AuthController::class, 'me']);
    });

});
Route::prefix('v1/admin/auth')->group(function () {
    Route::post('login', [AdminAuthController::class, 'login'])->middleware('throttle:10,1,admin-login');
    Route::post('verify-2fa', [AdminAuthController::class, 'verifyTwoFactor'])->middleware('throttle:5,1,admin-2fa');
    Route::get('verify-email/{user}/{hash}', [AdminAuthController::class, 'verifyEmail'])
        ->middleware('signed')->name('admin.verify-email');

    Route::post('forgot-password', [AdminAuthController::class, 'forgotPassword']);
    Route::post('reset-password', [AdminAuthController::class, 'resetPassword']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('logout', [AdminAuthController::class, 'logout']);
        Route::get('me', [AdminAuthController::class, 'me']);
    });
});
Route::prefix('v1/admin')->middleware('auth:sanctum')->group(function () {
    Route::get('stations', [AdminStationController::class, 'index'])->middleware('permission:stations.view');
    Route::post('stations', [AdminStationController::class, 'store'])->middleware('permission:stations.create');
    Route::get('stations/{station}', [AdminStationController::class, 'show'])->middleware('permission:stations.view');
    Route::patch('stations/{station}', [AdminStationController::class, 'update'])->middleware('permission:stations.update');
    Route::delete('stations/{station}', [AdminStationController::class, 'destroy'])->middleware('permission:stations.delete');

    Route::get('chargers', [AdminChargerController::class, 'index'])->middleware('permission:chargers.view');
    Route::post('chargers', [AdminChargerController::class, 'store'])->middleware('permission:chargers.create');
    Route::get('chargers/{charger}', [AdminChargerController::class, 'show'])->middleware('permission:chargers.view');
    Route::patch('chargers/{charger}', [AdminChargerController::class, 'update'])->middleware('permission:chargers.update');
    Route::delete('chargers/{charger}', [AdminChargerController::class, 'destroy'])->middleware('permission:chargers.delete');

    Route::get('pricing', [AdminPricingController::class, 'index'])->middleware('permission:pricing.view');
    Route::patch('pricing/{pricing}', [AdminPricingController::class, 'update'])->middleware('permission:pricing.update');

    Route::patch('chargers/{charger}/confirm-departure', [AdminChargingSessionController::class, 'confirmDeparture'])->middleware('permission:chargers.update');

    Route::post('chargers/{charger}/report-issue', [AdminChargerController::class, 'reportIssue'])->middleware('permission:chargers.update');

    Route::get('reservations', [AdminReservationController::class, 'index'])->middleware('permission:reservations.view');
    Route::get('reservations/{reservation}', [AdminReservationController::class, 'show'])->middleware('permission:reservations.view');
    Route::patch('reservations/{reservation}/cancel', [AdminReservationController::class, 'cancel'])->middleware('permission:reservations.update');
    Route::patch('reservations/{reservation}/status', [AdminReservationController::class, 'updateStatus'])->middleware('permission:reservations.update');

    Route::get('charging-sessions', [AdminChargingSessionController::class, 'index'])->middleware('permission:sessions.view');
    Route::get('charging-sessions/{session}', [AdminChargingSessionController::class, 'show'])->middleware('permission:sessions.view');
    Route::post('charging-sessions/{session}/stop', [AdminChargingSessionController::class, 'stop'])->middleware('permission:sessions.update');

    Route::get('payments', [AdminPaymentController::class, 'index'])->middleware('permission:payments.view');
    Route::get('payments/{payment}', [AdminPaymentController::class, 'show'])->middleware('permission:payments.view');
    Route::patch('payments/{payment}/confirm-cash', [AdminPaymentController::class, 'confirmCash'])->middleware('permission:payments.update');
    Route::post('payments/{payment}/refund', [AdminPaymentController::class, 'refund'])->middleware('permission:payments.update');

    Route::get('wallet-transactions', [AdminWalletController::class, 'transactions'])->middleware('permission:payments.view');
    Route::get('users/{user}/wallet', [AdminWalletController::class, 'show'])->middleware('permission:payments.view');
    Route::post('users/{user}/wallet/adjust', [AdminWalletController::class, 'adjust'])->middleware('permission:payments.update');

    Route::get('dashboard', [AdminReportController::class, 'dashboard'])->middleware('permission:reports.view');
    Route::get('reports/{type}', [AdminReportController::class, 'show'])
        ->whereIn('type', ['users', 'stations', 'popular-stations', 'sessions', 'reservations', 'payments', 'revenue', 'energy'])
        ->middleware('permission:reports.view');


    Route::get('admins', [AdminUserController::class, 'index'])->middleware('permission:users.view');
    Route::post('admins', [AdminUserController::class, 'store'])->middleware('permission:users.create');
    Route::patch('admins/{admin}/roles', [AdminUserController::class, 'updateRoles'])->middleware('permission:users.update');
    Route::patch('admins/{admin}/status', [AdminUserController::class, 'updateStatus'])->middleware('permission:users.update');
    Route::delete('admins/{admin}', [AdminUserController::class, 'destroy'])->middleware('permission:users.delete');

    Route::get('users', [AdminEvUserController::class, 'index'])->middleware('permission:users.view');
    Route::get('users/{user}', [AdminEvUserController::class, 'show'])->middleware('permission:users.view');
    Route::patch('users/{user}/status', [AdminEvUserController::class, 'updateStatus'])->middleware('permission:users.update');
    Route::patch('users/{user}', [AdminEvUserController::class, 'update'])->middleware('permission:users.update');

    Route::get('charging-types', [AdminChargerController::class, 'chargingTypes'])->middleware('permission:chargers.view');
    Route::get('connectors', [AdminConnectorController::class, 'index'])->middleware('permission:chargers.view');
    Route::post('connectors', [AdminConnectorController::class, 'store'])->middleware('permission:chargers.create');
    Route::patch('connectors/{connector}', [AdminConnectorController::class, 'update'])->middleware('permission:chargers.update');
    Route::delete('connectors/{connector}', [AdminConnectorController::class, 'destroy'])->middleware('permission:chargers.delete');

    Route::get('roles', [AdminRoleController::class, 'index'])->middleware('permission:roles.view');
    Route::get('permissions', [AdminRoleController::class, 'permissions'])->middleware('permission:roles.view');
    Route::post('roles', [AdminRoleController::class, 'store'])->middleware('permission:roles.create');
    Route::patch('roles/{role}', [AdminRoleController::class, 'update'])->middleware('permission:roles.update');
    Route::delete('roles/{role}', [AdminRoleController::class, 'destroy'])->middleware('permission:roles.delete');
    Route::post('notifications', [AdminNotificationController::class, 'store'])->middleware('permission:users.update');

    Route::get('tickets', [AdminTicketController::class, 'index'])->middleware('permission:tickets.view');
    Route::get('tickets/{ticket}', [AdminTicketController::class, 'show'])->middleware('permission:tickets.view');
    Route::patch('tickets/{ticket}', [AdminTicketController::class, 'update'])->middleware('permission:tickets.update');
    Route::post('tickets/{ticket}/reply', [AdminTicketController::class, 'reply'])->middleware('permission:tickets.update');


    Route::get('reviews', [AdminReviewController::class, 'index'])->middleware('permission:stations.view');
    Route::delete('reviews/{review}', [AdminReviewController::class, 'destroy'])->middleware('permission:stations.update');

});

Route::prefix('v1')->middleware('auth:sanctum')->group(function () {
    Route::get('charging-sessions/active', [ChargingSessionController::class, 'active']);
    Route::apiResource('charging-sessions', ChargingSessionController::class)->only(['index', 'store', 'show']);
    Route::post('charging-sessions/{charging_session}/stop', [ChargingSessionController::class, 'stop']);
    Route::get('wallet', [WalletController::class, 'show']);
    Route::get('wallet/transactions', [WalletController::class, 'transactions']);
    Route::post('wallet/deposit', [WalletController::class, 'deposit']);
    Route::apiResource('payments', PaymentController::class)->only(['index', 'store', 'show']);
    Route::apiResource('vehicles', VehicleController::class);
    Route::apiResource('reservations', ReservationController::class)->only(['index', 'store', 'show', 'destroy']);

    Route::get('notifications', [NotificationController::class, 'index']);
    Route::put('notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::put('notifications/{notification}/read', [NotificationController::class, 'markRead']);
    Route::post('notifications/token', [NotificationController::class, 'storeToken']);
    Route::delete('notifications/token', [NotificationController::class, 'destroyToken']);

    Route::get('tickets', [TicketController::class, 'index']);
    Route::post('tickets', [TicketController::class, 'store']);
    Route::get('tickets/{ticket}', [TicketController::class, 'show']);
    Route::post('tickets/{ticket}/reply', [TicketController::class, 'reply']);

    Route::post('reviews', [ReviewController::class, 'store']);
    Route::delete('reviews/{review}', [ReviewController::class, 'destroy']);

    Route::get('favorites', [FavoriteController::class, 'index']);
    Route::post('favorites/{station}', [FavoriteController::class, 'store']);
    Route::delete('favorites/{station}', [FavoriteController::class, 'destroy']);

    Route::patch('profile', [ProfileController::class, 'update']);
    Route::put('profile/password', [ProfileController::class, 'changePassword']);
    Route::delete('profile', [ProfileController::class, 'destroy']);
});
Route::prefix('v1')->group(function () {
    Route::get('stations', [StationController::class, 'index']);
    Route::get('stations/{station}', [StationController::class, 'show']);
    Route::get('stations/{station}/chargers', [StationController::class, 'chargers']);
    Route::get('connectors', [ConnectorController::class, 'index']);
    Route::get('stations/{station}/reviews', [ReviewController::class, 'index']);
});
Route::post('v1/stripe/webhook', StripeWebhookController::class);



