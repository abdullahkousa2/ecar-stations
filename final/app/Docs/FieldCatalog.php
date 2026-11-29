<?php

namespace App\Docs;

/**
 * Descriptions and realistic examples for request fields, replacing Scribe's random values
 * ("phone": "architecto"). A key "METHOD uri field" overrides the generic field entry.
 */
class FieldCatalog
{
    /** field => [description, example] */
    public const FIELDS = [
        // accounts
        'full_name' => ['Full name.', 'Ahmad Haddad'],
        'phone' => ['Mobile number — the driver\'s login identifier.', '0944000001'],
        'email' => ['Email address — the admin\'s login identifier.', 'admin@ecarstations.test'],
        'password' => ['At least 8 characters. Send `password_confirmation` with the same value where a new password is set.', 'password'],
        'current_password' => ['The password in use now.', 'password'],
        'otp_code' => ['The 6-digit code (in the demo build it is written to `storage/logs/laravel.log`).', '482913'],
        'two_factor_enabled' => ['Ask for an SMS code on every login.', true],
        'role' => ['Role name for the new account.', 'support-staff'],
        'roles' => ['Role names; replaces the current ones.', ['station-manager']],
        'permissions' => ['Permission names (`resource.action`) — see `GET /admin/permissions`.', ['stations.view', 'chargers.view', 'chargers.update']],
        'user_ids' => ['Recipient user ids (when `target` is `users`).', [22, 23]],

        // vehicles
        'manufacturer' => ['Car maker.', 'Tesla'],
        'model' => ['Car model.', 'Model 3'],
        'year' => ['Model year.', 2023],
        'battery_capacity_kwh' => ['Usable battery capacity in kWh — used for the SOC math.', 60],
        'ac_max_power_kw' => ['Max AC charging power the car accepts (kW). 0 if the car cannot charge on AC.', 11],
        'dc_max_power_kw' => ['Max DC fast-charging power the car accepts (kW). 0 if the car cannot charge on DC.', 170],
        'connector_ids' => ['Connector types the car supports — see `GET /connectors`.', [1, 2]],
        'is_default' => ['Make this the default vehicle.', true],

        // stations & chargers
        'address' => ['Street address.', 'Baramkeh, Al-Thawra Street'],
        'city' => ['City.', 'Damascus'],
        'latitude' => ['Latitude for the map.', 33.5138],
        'longitude' => ['Longitude for the map.', 36.2765],
        'working_hours' => ['Opening hours.', '24/7'],
        'facilities' => ['Amenities on site.', ['parking', 'cafe', 'wifi']],
        'contact_info' => ['Phone or email of the station.', '+963 11 000 0000'],
        'station_id' => ['Station id.', 1],
        'charging_type_id' => ['Charging type (AC_7 … DC_250) — sets the current and speed class.', 5],
        'connector_id' => ['Connector type id — must be active.', 2],
        'power_kw' => ['Rated charger power in kW.', 50],
        'set_maintenance' => ['Also switch an available charger to `maintenance`.', true],
        'charging_current' => ['AC or DC.', 'DC'],
        'max_power_kw' => ['Highest power the connector standard supports (kW).', 250],
        'price_per_kwh' => ['New price per kWh in USD.', 0.4],

        // booking & charging
        'vehicle_id' => ['One of your vehicles.', 3],
        'charger_id' => ['Charger to use.', 2],
        'date' => ['Reservation day (Y-m-d), today or later.', '2026-10-05'],
        'start_time' => ['Start time (H:i).', '14:30'],
        'duration_minutes' => ['Length of the slot in minutes.', 60],
        'reservation_id' => ['Start from this reservation — only during its time slot.', 145],
        'start_soc' => ['Battery level now, in % (SOC = State of Charge).', 20],
        'target_soc' => ['Battery level to stop at, in % (above `start_soc`).', 80],
        'charging_session_id' => ['A completed charging session of yours.', 396],

        // payments
        'method' => ['wallet, cash or stripe.', 'wallet'],
        'amount' => ['Amount in USD.', 50],
        'reason' => ['Why — kept for the audit trail and shown to the driver.', 'Charger fault during the session'],

        // engagement
        'rating' => ['1 to 5 stars.', 5],
        'comment' => ['Optional review text.', 'Fast chargers and clean parking.'],
        'subject' => ['Short summary.', 'Charger stopped early'],
        'category' => ['charger, payment, reservation, account or other.', 'charger'],
        'message' => ['Message text.', 'The charger stopped at 45% and would not restart.'],
        'assigned_to' => ['Support staff member to assign (user id).', 20],
        'target' => ['all (every active driver) or users (the ids in `user_ids`).', 'all'],
        'title' => ['Notification title.', 'Planned maintenance'],
        'body' => ['Notification text.', 'Mezzeh station closes early tonight for maintenance.'],
        'platform' => ['android, ios or web.', 'web'],

        // list filters
        'from' => ['From this date (Y-m-d).', '2026-09-01'],
        'to' => ['Until this date (Y-m-d).', '2026-09-30'],
        'user_id' => ['Only this user.', 22],
    ];

    /** "METHOD uri field" => [description, example] — for fields whose meaning depends on the endpoint. */
    public const OVERRIDES = [
        'POST api/v1/admin/stations name' => ['Station name.', 'Mezzeh Charging Station'],
        'PATCH api/v1/admin/stations/{station} name' => ['Station name.', 'Mezzeh Charging Station'],
        'POST api/v1/admin/stations description' => ['Short description.', 'Six chargers next to the Mezzeh highway exit.'],
        'PATCH api/v1/admin/stations/{station} description' => ['Short description.', 'Six chargers next to the Mezzeh highway exit.'],
        'POST api/v1/admin/stations status' => ['active, maintenance or inactive.', 'active'],
        'PATCH api/v1/admin/stations/{station} status' => ['active, maintenance or inactive.', 'maintenance'],
        'POST api/v1/admin/chargers status' => ['available, maintenance or out_of_service.', 'available'],
        'PATCH api/v1/admin/chargers/{charger} status' => ['available, maintenance or out_of_service.', 'maintenance'],
        'POST api/v1/admin/chargers code' => ['Unique charger code.', 'DC-50-CCS-2'],
        'PATCH api/v1/admin/chargers/{charger} code' => ['Unique charger code.', 'DC-50-CCS-2'],
        'POST api/v1/admin/connectors name' => ['Connector type name.', 'GB/T'],
        'PATCH api/v1/admin/connectors/{connector} name' => ['Connector type name.', 'GB/T'],
        'POST api/v1/admin/connectors status' => ['active or inactive (inactive types cannot be used for new chargers).', 'active'],
        'PATCH api/v1/admin/connectors/{connector} status' => ['active or inactive (inactive types cannot be used for new chargers).', 'inactive'],
        'POST api/v1/admin/roles name' => ['Lowercase letters, digits and dashes.', 'night-shift'],
        'PATCH api/v1/admin/roles/{role} name' => ['New name (custom roles only).', 'night-crew'],
        'PATCH api/v1/admin/tickets/{ticket} status' => ['open, in_progress, resolved or closed.', 'in_progress'],
        'PATCH api/v1/admin/users/{user}/status status' => ['active or suspended.', 'suspended'],
        'POST api/v1/admin/users/{user}/wallet/adjust amount' => ['Positive to credit, negative to debit (USD).', 20],
        'POST api/v1/wallet/deposit amount' => ['Top-up amount in USD (card minimum $0.50).', 50],
        'POST api/v1/admin/auth/reset-password token' => ['Token from the reset link in the email.', 'e3b0c44298fc1c149afbf4c8996fb924'],
        'POST api/v1/notifications/token token' => ['FCM registration token from the Firebase SDK (`getToken`).', 'fbWsGFg28S93vHnG0ycxKA:APA91bERV0f6kirWKtCrXNHzLclbXCo2f0rM'],
        'DELETE api/v1/notifications/token token' => ['The FCM token to remove.', 'fbWsGFg28S93vHnG0ycxKA:APA91bERV0f6kirWKtCrXNHzLclbXCo2f0rM'],
        'POST api/v1/tickets station_id' => ['Related station (optional).', 1],
        'POST api/v1/tickets charging_session_id' => ['Related charging session (optional).', 396],
        'GET api/v1/admin/payments status' => ['pending, paid, failed or refunded.', 'failed'],
        'GET api/v1/admin/payments type' => ['charging or wallet_deposit.', 'charging'],
        'GET api/v1/admin/payments method' => ['wallet, cash or stripe.', 'stripe'],
        'GET api/v1/admin/wallet-transactions type' => ['deposit, charging_payment, refund or adjustment.', 'adjustment'],
        'GET api/v1/charging-sessions status' => ['active or completed.', 'completed'],
        'GET api/v1/reservations status' => ['confirmed, cancelled, expired or completed.', 'completed'],
        'GET api/v1/payments status' => ['pending, paid, failed or refunded.', 'paid'],
        'PATCH api/v1/admin/reservations/{reservation}/status status' => ['cancelled, expired (no-show) or completed.', 'expired'],
    ];

    public static function lookup(string $method, string $uri, string $field): ?array
    {
        return self::OVERRIDES["{$method} {$uri} {$field}"] ?? self::FIELDS[$field] ?? null;
    }
}
