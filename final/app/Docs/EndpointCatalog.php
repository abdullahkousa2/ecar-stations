<?php

namespace App\Docs;

use App\Models\Charger;
use App\Models\Station;
use App\Models\SupportTicket;
use App\Models\User;

/**
 * Human-written API documentation, read by the Scribe strategies in App\Docs\Strategies.
 * Keyed by "METHOD uri" exactly as `php artisan route:list` prints it.
 * Keeping it here (instead of docblocks in 30 controllers) leaves the controllers clean.
 */
class EndpointCatalog
{
    public const GROUPS = [
        'Authentication — EV users' => 'Phone + password accounts for drivers. New phones are verified with a 6-digit OTP (One-Time Password). The SMS gateway is stubbed: codes are written to `storage/logs/laravel.log`.',
        'Authentication — Admin dashboard' => 'Email + password accounts for administrators and staff. Two-factor authentication is mandatory: login emails a 6-digit code, and only `verify-2fa` returns a token. Accounts created by another admin must confirm their email through a signed link before the first login.',
        'Profile' => 'The signed-in user (driver or admin) manages their own account.',
        'Stations & connectors' => 'Public catalogue used by the map and search screens — no token needed.',
        'Vehicles' => 'A driver\'s vehicles and the connector types each one supports. Used for the compatibility check before charging.',
        'Reservations' => 'Book a charger for a time slot. A reservation not used within 15 minutes of its start becomes `expired` (no-show) automatically.',
        'Charging sessions' => 'The charging simulator. Actual power = MIN(charger power, vehicle AC/DC max). SOC, energy and cost advance every 10 seconds (scheduler `charging:tick`), and the session stops automatically at the target SOC. The charger then stays `charging_completed` until station staff confirm the vehicle left.',
        'Payments & wallet' => 'Every completed session gets a payment record (`pending`). Drivers pay it by wallet, cash (confirmed by staff) or card (Stripe). Wallet top-ups go through Stripe and are credited only by the verified webhook.',
        'Reviews & favorites' => 'Ratings (1–5) after a completed session, and a list of favourite stations.',
        'Notifications' => 'In-app notification inbox and FCM (Firebase Cloud Messaging) device tokens for push notifications.',
        'Support tickets' => 'Drivers open tickets and exchange replies with support staff.',
        'Webhooks' => 'Called by external services, not by clients.',
        'Admin — Stations, chargers & pricing' => 'Charging infrastructure. Staff tied to a station (`station_id`) only see and manage their own station.',
        'Admin — Reservations & sessions' => 'Operations on reservations and live charging sessions.',
        'Admin — Payments & wallets' => 'Payment records, cash confirmation, refunds and wallet management.',
        'Admin — Users & roles' => 'Dashboard accounts, EV users, and RBAC (Role-Based Access Control) with Spatie Permission.',
        'Admin — Support, reviews & broadcasts' => 'Ticket handling, review moderation and broadcast notifications.',
        'Admin — Reports' => 'Dashboard statistics and reports. Scoped to the staff member\'s station when they are tied to one.',
    ];

    /** [group, title, description, authenticated] */
    public const ENDPOINTS = [
        // ---------- EV auth
        'POST api/v1/auth/register' => ['Authentication — EV users', 'Register', 'Creates a driver account with the `ev-user` role and sends an OTP to the phone. No token is returned until the phone is verified.', false],
        'POST api/v1/auth/verify-otp' => ['Authentication — EV users', 'Verify OTP', 'Confirms the phone (first login) or completes a two-factor login. Returns the access token. Codes expire after 10 minutes.', false],
        'POST api/v1/auth/resend-otp' => ['Authentication — EV users', 'Resend OTP', 'Issues a new OTP; the previous one stops working.', false],
        'POST api/v1/auth/login' => ['Authentication — EV users', 'Login', 'Returns a token directly — or `requires_otp: true` (no token) when the phone is not verified yet or the driver enabled two-factor authentication. Then call `verify-otp`.', false],
        'POST api/v1/auth/forgot-password' => ['Authentication — EV users', 'Forgot password', 'Sends an OTP to the phone for resetting the password.', false],
        'POST api/v1/auth/reset-password' => ['Authentication — EV users', 'Reset password', 'Sets a new password using the OTP from `forgot-password`.', false],
        'POST api/v1/auth/logout' => ['Authentication — EV users', 'Logout', 'Revokes the current token.', true],
        'GET api/v1/auth/me' => ['Authentication — EV users', 'Current user', 'The signed-in user.', true],

        // ---------- Admin auth
        'POST api/v1/admin/auth/login' => ['Authentication — Admin dashboard', 'Login (step 1)', 'Checks email + password and emails a 6-digit code. Returns `requires_2fa: true` and no token. Unverified emails get 403 and a fresh confirmation link. Limited to 10 attempts per minute.', false],
        'POST api/v1/admin/auth/verify-2fa' => ['Authentication — Admin dashboard', 'Verify 2FA code (step 2)', 'Exchanges the emailed code for an access token, with the admin\'s roles and station. A code works once. Limited to 5 attempts per minute.', false],
        'GET api/v1/admin/auth/verify-email/{user}/{hash}' => ['Authentication — Admin dashboard', 'Confirm email', 'The signed link from the confirmation email (valid 24 hours). A tampered or expired link returns 403.', false],
        'POST api/v1/admin/auth/forgot-password' => ['Authentication — Admin dashboard', 'Forgot password', 'Emails a password-reset link.', false],
        'POST api/v1/admin/auth/reset-password' => ['Authentication — Admin dashboard', 'Reset password', 'Sets a new password with the token from the reset link.', false],
        'POST api/v1/admin/auth/logout' => ['Authentication — Admin dashboard', 'Logout', 'Revokes the current token.', true],
        'GET api/v1/admin/auth/me' => ['Authentication — Admin dashboard', 'Current admin', 'The signed-in admin with roles and assigned station.', true],

        // ---------- Profile
        'PATCH api/v1/profile' => ['Profile', 'Update profile', 'Name, phone, email, and (drivers only) `two_factor_enabled`. A new phone must be re-verified by OTP; a new admin email must be re-confirmed by link. The response lists these in `notices`.', true],
        'PUT api/v1/profile/password' => ['Profile', 'Change password', 'Requires the current password. Signs out every other device, keeping the current one.', true],
        'DELETE api/v1/profile' => ['Profile', 'Delete account', 'Drivers only. Refused while a session is active or unpaid. Cancels upcoming reservations, revokes tokens and frees the phone/email (soft delete: `status = deleted`, history kept for reports).', true],

        // ---------- Public stations
        'GET api/v1/stations' => ['Stations & connectors', 'Search stations', 'Search by name/city, filter by availability, AC/DC, connector, power and max price, and sort by `name`, `distance` (needs `lat`/`lng`), `availability`, `rating` or `price`. Each station includes `min_price_per_kwh`, charger counts, average rating and a Google Maps link.', false],
        'GET api/v1/stations/{station}' => ['Stations & connectors', 'Station details', 'Station with its chargers (type, connector, status), rating and current prices.', false],
        'GET api/v1/stations/{station}/chargers' => ['Stations & connectors', 'Station chargers', 'Chargers of a station ordered by power.', false],
        'GET api/v1/stations/{station}/reviews' => ['Stations & connectors', 'Station reviews', 'Paginated reviews of a station.', false],
        'GET api/v1/connectors' => ['Stations & connectors', 'Connector types', 'Active connector types (Type 2, CCS2, CHAdeMO …) for the vehicle form and the search filter.', false],

        // ---------- Vehicles
        'GET api/v1/vehicles' => ['Vehicles', 'List vehicles', 'The driver\'s vehicles with their connectors, default vehicle first. Paginated.', true],
        'POST api/v1/vehicles' => ['Vehicles', 'Add vehicle', 'Battery capacity and AC/DC max power drive the simulator\'s math. `connector_ids` lists the connector types the car accepts.', true],
        'GET api/v1/vehicles/{vehicle}' => ['Vehicles', 'Vehicle details', '', true],
        'PUT api/v1/vehicles/{vehicle}' => ['Vehicles', 'Update vehicle', 'Setting `is_default` clears it on the other vehicles.', true],
        'PATCH api/v1/vehicles/{vehicle}' => ['Vehicles', 'Update vehicle (partial)', '', true],
        'DELETE api/v1/vehicles/{vehicle}' => ['Vehicles', 'Delete vehicle', '', true],

        // ---------- Reservations
        'GET api/v1/reservations' => ['Reservations', 'List reservations', 'Paginated, newest first; filter by `status`.', true],
        'POST api/v1/reservations' => ['Reservations', 'Create reservation', 'Checks the vehicle\'s connector against the charger and rejects overlapping bookings (for the charger and for the driver). The charger is held as `reserved` during the slot.', true],
        'GET api/v1/reservations/{reservation}' => ['Reservations', 'Reservation details', '', true],
        'DELETE api/v1/reservations/{reservation}' => ['Reservations', 'Cancel reservation', 'Releases the held charger.', true],

        // ---------- Charging
        'GET api/v1/charging-sessions' => ['Charging sessions', 'Charging history', 'Station, charger, date, duration, energy, cost and `payment_status` for every session. Filter by date range (`from`/`to`) and `status`. Paginated.', true],
        'POST api/v1/charging-sessions' => ['Charging sessions', 'Start charging', 'Walk-in or from a reservation (`reservation_id`, only during its slot). Checks connector compatibility, computes the actual power, and refuses with 409 if the estimated end would run into someone else\'s reservation.', true],
        'GET api/v1/charging-sessions/active' => ['Charging sessions', 'Active session', 'The driver\'s running session, recalculated to this second (SOC, energy, cost) — or `null`.', true],
        'GET api/v1/charging-sessions/{charging_session}' => ['Charging sessions', 'Session details', 'Recalculates a running session, and includes the `summary` (duration, start/end SOC, energy, power, price, cost, payment status) once completed.', true],
        'POST api/v1/charging-sessions/{charging_session}/stop' => ['Charging sessions', 'Stop charging', 'Stops before the target SOC and bills the energy delivered so far. Returns the session summary.', true],

        // ---------- Payments & wallet
        'GET api/v1/payments' => ['Payments & wallet', 'Payment history', 'Paginated; filter by `status`.', true],
        'POST api/v1/payments' => ['Payments & wallet', 'Pay for a session', '`wallet` pays immediately; `cash` stays pending until staff confirm it; `stripe` returns a `client_secret` to confirm on the client — the webhook marks it paid.', true],
        'GET api/v1/payments/{payment}' => ['Payments & wallet', 'Payment details', '', true],
        'GET api/v1/wallet' => ['Payments & wallet', 'Wallet balance', '', true],
        'GET api/v1/wallet/transactions' => ['Payments & wallet', 'Wallet transactions', 'Deposits, charging payments, refunds and adjustments with the balance after each. Paginated.', true],
        'POST api/v1/wallet/deposit' => ['Payments & wallet', 'Top up wallet', 'Creates a Stripe PaymentIntent. The balance is credited only when Stripe\'s signed `payment_intent.succeeded` webhook arrives.', true],

        // ---------- Reviews & favorites
        'POST api/v1/reviews' => ['Reviews & favorites', 'Review a station', 'Pass the `charging_session_id` of your completed session; one review per session.', true],
        'DELETE api/v1/reviews/{review}' => ['Reviews & favorites', 'Delete own review', '', true],
        'GET api/v1/favorites' => ['Reviews & favorites', 'Favourite stations', '', true],
        'POST api/v1/favorites/{station}' => ['Reviews & favorites', 'Add to favourites', '', true],
        'DELETE api/v1/favorites/{station}' => ['Reviews & favorites', 'Remove from favourites', '', true],

        // ---------- Notifications
        'GET api/v1/notifications' => ['Notifications', 'Notification inbox', 'Paginated, with `unread_count`.', true],
        'PUT api/v1/notifications/read-all' => ['Notifications', 'Mark all as read', '', true],
        'PUT api/v1/notifications/{notification}/read' => ['Notifications', 'Mark as read', '', true],
        'POST api/v1/notifications/token' => ['Notifications', 'Register device token', 'Saves the FCM token of this browser/device so push notifications reach it. Re-registering the same token moves it to the current user.', true],
        'DELETE api/v1/notifications/token' => ['Notifications', 'Remove device token', 'Call on logout so the device stops receiving pushes.', true],

        // ---------- Tickets
        'GET api/v1/tickets' => ['Support tickets', 'My tickets', '', true],
        'POST api/v1/tickets' => ['Support tickets', 'Open ticket', 'Categories: charger, payment, reservation, account, other. Optionally linked to a station.', true],
        'GET api/v1/tickets/{ticket}' => ['Support tickets', 'Ticket details', 'With the conversation.', true],
        'POST api/v1/tickets/{ticket}/reply' => ['Support tickets', 'Reply to ticket', '', true],

        // ---------- Webhooks
        'POST api/v1/stripe/webhook' => ['Webhooks', 'Stripe webhook', 'Verified with the `Stripe-Signature` header (`STRIPE_WEBHOOK_SECRET`). Handles `payment_intent.succeeded` (marks paid, credits wallet top-ups) and `payment_intent.payment_failed`.', false],

        // ---------- Admin infrastructure
        'GET api/v1/admin/stations' => ['Admin — Stations, chargers & pricing', 'List stations', '', true],
        'POST api/v1/admin/stations' => ['Admin — Stations, chargers & pricing', 'Create station', '', true],
        'GET api/v1/admin/stations/{station}' => ['Admin — Stations, chargers & pricing', 'Station details', 'With its chargers (type and connector).', true],
        'PATCH api/v1/admin/stations/{station}' => ['Admin — Stations, chargers & pricing', 'Update station', 'Includes status: active, maintenance, inactive.', true],
        'DELETE api/v1/admin/stations/{station}' => ['Admin — Stations, chargers & pricing', 'Delete station', 'Refused while the station has history; set it to inactive instead.', true],
        'GET api/v1/admin/chargers' => ['Admin — Stations, chargers & pricing', 'List chargers', '', true],
        'POST api/v1/admin/chargers' => ['Admin — Stations, chargers & pricing', 'Create charger', 'The connector must be active.', true],
        'GET api/v1/admin/chargers/{charger}' => ['Admin — Stations, chargers & pricing', 'Charger details', '', true],
        'PATCH api/v1/admin/chargers/{charger}' => ['Admin — Stations, chargers & pricing', 'Update charger', '', true],
        'DELETE api/v1/admin/chargers/{charger}' => ['Admin — Stations, chargers & pricing', 'Delete charger', '', true],
        'POST api/v1/admin/chargers/{charger}/report-issue' => ['Admin — Stations, chargers & pricing', 'Report charger issue', 'Opens a support ticket for the charger and can switch it to `maintenance`.', true],
        'GET api/v1/admin/charging-types' => ['Admin — Stations, chargers & pricing', 'List charging types', 'The fixed AC/DC power levels (7–250 kW) a charger can be created with.', true],
        'GET api/v1/admin/connectors' => ['Admin — Stations, chargers & pricing', 'List connectors', 'With how many chargers and vehicles use each one.', true],
        'POST api/v1/admin/connectors' => ['Admin — Stations, chargers & pricing', 'Create connector', 'Type (name), AC/DC current, max power and status.', true],
        'PATCH api/v1/admin/connectors/{connector}' => ['Admin — Stations, chargers & pricing', 'Update connector', 'AC/DC cannot change while chargers use the connector.', true],
        'DELETE api/v1/admin/connectors/{connector}' => ['Admin — Stations, chargers & pricing', 'Delete connector', 'Refused while chargers or vehicles use it — set it to inactive instead.', true],
        'GET api/v1/admin/pricing' => ['Admin — Stations, chargers & pricing', 'Pricing', 'Price per kWh for AC and DC charging.', true],
        'PATCH api/v1/admin/pricing/{pricing}' => ['Admin — Stations, chargers & pricing', 'Update price', 'Applies to sessions started after the change; running sessions keep their price.', true],

        // ---------- Admin operations
        'GET api/v1/admin/reservations' => ['Admin — Reservations & sessions', 'List reservations', '', true],
        'GET api/v1/admin/reservations/{reservation}' => ['Admin — Reservations & sessions', 'Reservation details', '', true],
        'PATCH api/v1/admin/reservations/{reservation}/cancel' => ['Admin — Reservations & sessions', 'Cancel reservation', 'The driver is notified and the charger released.', true],
        'PATCH api/v1/admin/reservations/{reservation}/status' => ['Admin — Reservations & sessions', 'Change reservation status', 'A confirmed reservation can become `cancelled`, `expired` (no-show, only after its start time) or `completed`. Finished reservations cannot change.', true],
        'GET api/v1/admin/charging-sessions' => ['Admin — Reservations & sessions', 'List sessions', 'Active and completed sessions with payment status.', true],
        'GET api/v1/admin/charging-sessions/{session}' => ['Admin — Reservations & sessions', 'Session details', 'Recalculated live, with payments and summary.', true],
        'POST api/v1/admin/charging-sessions/{session}/stop' => ['Admin — Reservations & sessions', 'Force-stop session', 'Ends a running session on the driver\'s behalf and bills the energy delivered.', true],
        'PATCH api/v1/admin/chargers/{charger}/confirm-departure' => ['Admin — Reservations & sessions', 'Confirm vehicle departure', 'Frees a `charging_completed` charger after the vehicle leaves. Drivers still parked 15 minutes after completion trigger an overstay notification to the station staff.', true],

        // ---------- Admin payments
        'GET api/v1/admin/payments' => ['Admin — Payments & wallets', 'List payments', 'Includes failed payments (`status=failed`).', true],
        'GET api/v1/admin/payments/{payment}' => ['Admin — Payments & wallets', 'Payment details', '', true],
        'PATCH api/v1/admin/payments/{payment}/confirm-cash' => ['Admin — Payments & wallets', 'Confirm cash payment', 'Also works for a pending session payment whose driver never chose a method.', true],
        'POST api/v1/admin/payments/{payment}/refund' => ['Admin — Payments & wallets', 'Refund payment', 'Full refund of a paid charging payment: card payments go back to the card through Stripe; wallet and cash payments are credited to the wallet. The driver is notified.', true],
        'GET api/v1/admin/wallet-transactions' => ['Admin — Payments & wallets', 'Wallet transactions', 'All wallets, with who performed each adjustment.', true],
        'GET api/v1/admin/users/{user}/wallet' => ['Admin — Payments & wallets', 'User wallet', 'Balance and transaction history of one driver.', true],
        'POST api/v1/admin/users/{user}/wallet/adjust' => ['Admin — Payments & wallets', 'Adjust wallet', 'Positive amount credits, negative debits (never below zero). A reason is required and kept with the admin\'s id for audit.', true],

        // ---------- Admin users & roles
        'GET api/v1/admin/admins' => ['Admin — Users & roles', 'List dashboard accounts', 'Every account holding a role other than `ev-user`, with roles and station.', true],
        'POST api/v1/admin/admins' => ['Admin — Users & roles', 'Create dashboard account', 'There is no self-registration for admins. `station_id` is required for `station-manager`. A confirmation link is emailed to the new account.', true],
        'PATCH api/v1/admin/admins/{admin}/roles' => ['Admin — Users & roles', 'Change roles', 'Replaces the account\'s roles, and optionally its station.', true],
        'PATCH api/v1/admin/admins/{admin}/status' => ['Admin — Users & roles', 'Enable or disable staff account', 'Re-activates a disabled account, or disables one (its tokens are revoked). You cannot disable yourself.', true],
        'DELETE api/v1/admin/admins/{admin}' => ['Admin — Users & roles', 'Disable dashboard account', 'Suspends the account and revokes its tokens.', true],
        'GET api/v1/admin/users' => ['Admin — Users & roles', 'List EV users', 'Search by name, phone or email; filter by status.', true],
        'GET api/v1/admin/users/{user}' => ['Admin — Users & roles', 'EV user details', 'With vehicles, connectors and wallet.', true],
        'PATCH api/v1/admin/users/{user}' => ['Admin — Users & roles', 'Edit EV user', 'A changed phone must be re-verified by its owner at the next login.', true],
        'PATCH api/v1/admin/users/{user}/status' => ['Admin — Users & roles', 'Activate / suspend EV user', 'Suspending revokes the user\'s tokens.', true],
        'GET api/v1/admin/roles' => ['Admin — Users & roles', 'List roles', 'With permissions and user counts.', true],
        'GET api/v1/admin/permissions' => ['Admin — Users & roles', 'List permissions', 'Grouped by resource, in view / create / update / delete order.', true],
        'POST api/v1/admin/roles' => ['Admin — Users & roles', 'Create role', 'Custom roles can hold any permission set.', true],
        'PATCH api/v1/admin/roles/{role}' => ['Admin — Users & roles', 'Update role', 'Rename (custom roles only) and/or replace permissions. `super-admin` always has every permission and cannot be edited.', true],
        'DELETE api/v1/admin/roles/{role}' => ['Admin — Users & roles', 'Delete role', 'Default roles cannot be deleted; custom roles only when no user holds them.', true],

        // ---------- Admin support
        'GET api/v1/admin/tickets' => ['Admin — Support, reviews & broadcasts', 'List tickets', '', true],
        'GET api/v1/admin/tickets/{ticket}' => ['Admin — Support, reviews & broadcasts', 'Ticket details', '', true],
        'PATCH api/v1/admin/tickets/{ticket}' => ['Admin — Support, reviews & broadcasts', 'Update ticket', 'Status, category and assignee (the assignee must be support staff).', true],
        'POST api/v1/admin/tickets/{ticket}/reply' => ['Admin — Support, reviews & broadcasts', 'Reply to ticket', 'The driver is notified.', true],
        'GET api/v1/admin/reviews' => ['Admin — Support, reviews & broadcasts', 'List reviews', '', true],
        'DELETE api/v1/admin/reviews/{review}' => ['Admin — Support, reviews & broadcasts', 'Delete review', 'Moderation.', true],
        'POST api/v1/admin/notifications' => ['Admin — Support, reviews & broadcasts', 'Broadcast notification', 'To all active drivers or selected users — stored in their inbox and pushed through FCM.', true],

        // ---------- Admin reports
        'GET api/v1/admin/dashboard' => ['Admin — Reports', 'Dashboard statistics', 'Totals (users, stations, chargers, live sessions, revenue, energy, open tickets) and 30-day charts.', true],
        'GET api/v1/admin/reports/{type}' => ['Admin — Reports', 'Report', '`type` is one of: users, stations, popular-stations, sessions, reservations, payments, revenue, energy. Default range: the last 30 days.', true],
    ];

    /** Query filters read from the request without validation rules Scribe could detect. */
    public const QUERY = [
        // Overrides the random examples Scribe derives from SearchStationsRequest (null = left out of the example call).
        'GET api/v1/stations' => [
            'search' => ['string', 'Part of the station name.', null],
            'city' => ['string', 'Exact city.', 'Damascus'],
            'status' => ['string', 'active (default) or maintenance.', null],
            'lat' => ['number', 'Your latitude — required for sort=distance and radius_km.', 33.5102],
            'lng' => ['number', 'Your longitude.', 36.2913],
            'radius_km' => ['number', 'Only stations within this distance.', 25],
            'current' => ['string', 'AC or DC.', null],
            'connector_id' => ['integer', 'Only stations with this connector.', null],
            'min_power' => ['number', 'Minimum charger power in kW.', null],
            'max_price' => ['number', 'Maximum price per kWh.', null],
            'available_only' => ['boolean', 'Only stations with a free charger.', null],
            'sort' => ['string', 'name, distance, availability, rating or price.', 'distance'],
        ],
        'GET api/v1/admin/stations' => ['search' => ['string', 'Part of the station name.', 'Mezzeh'], 'status' => ['string', 'active, maintenance or inactive.', 'active']],
        'GET api/v1/admin/chargers' => ['station_id' => ['integer', 'Only this station.', 1], 'status' => ['string', 'Charger status.', 'available']],
        'GET api/v1/admin/reservations' => ['status' => ['string', 'confirmed, cancelled, expired or completed.', 'confirmed'], 'station_id' => ['integer', 'Only this station.', 1], 'date' => ['string', 'Reservations starting on this day (Y-m-d).', '2026-09-28']],
        'GET api/v1/admin/charging-sessions' => ['status' => ['string', 'active or completed.', 'active'], 'station_id' => ['integer', 'Only this station.', 1], 'user_id' => ['integer', 'Only this driver.', 3], 'from' => ['string', 'Started on/after (Y-m-d).', '2026-09-01'], 'to' => ['string', 'Started on/before (Y-m-d).', '2026-09-30']],
        'GET api/v1/admin/users' => ['search' => ['string', 'Name, phone or email.', '0944'], 'status' => ['string', 'active, suspended or deleted.', 'active']],
        'GET api/v1/admin/tickets' => ['status' => ['string', 'open, in_progress, resolved or closed.', 'open'], 'category' => ['string', 'charger, payment, reservation, account or other.', 'charger'], 'assigned_to' => ['integer', 'Tickets assigned to this staff member.', 2], 'mine' => ['boolean', 'Only tickets assigned to me.', true]],
        'GET api/v1/admin/reviews' => ['station_id' => ['integer', 'Only this station.', 1], 'rating' => ['integer', 'Only this star rating (1-5).', 1]],
        'GET api/v1/admin/reports/{type}' => ['from' => ['string', 'Start date (Y-m-d).', '2026-09-01'], 'to' => ['string', 'End date (Y-m-d).', '2026-09-30'], 'station_id' => ['integer', 'Only this station (sessions, reservations, revenue, energy).', 1]],
        'GET api/v1/notifications' => ['page' => ['integer', 'Page number.', 1]],
    ];

    /**
     * Real ids for the example calls, so the sample responses show data instead of 403/404.
     * They belong to the demo driver 0944000001 (seeded by DemoDataSeeder).
     */
    public static function urlExample(string $uri, string $parameter): mixed
    {
        $driver = User::where('phone', '0944000001')->first();

        return match ($parameter) {
            'type' => 'revenue',
            'user' => str_contains($uri, 'verify-email') ? null : $driver?->id,
            'charging_session', 'session' => $driver?->chargingSessions()->where('status', 'completed')->latest('id')->value('id'),
            'payment' => $driver?->payments()->where('type', 'charging')->latest('id')->value('id'),
            'vehicle' => $driver?->vehicles()->value('id'),
            'reservation' => $driver?->reservations()->latest('id')->value('id'),
            'ticket' => SupportTicket::withoutGlobalScopes()->where('user_id', $driver?->id)->value('id'),
            'station' => Station::withoutGlobalScopes()->where('status', 'active')->value('id'),
            'charger' => Charger::withoutGlobalScopes()->value('id'),
            default => null,
        };
    }
}
