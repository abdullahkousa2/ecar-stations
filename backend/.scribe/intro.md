# Introduction

REST API of the ECar Stations EV charging network: driver app endpoints, the charging simulator, payments, and the admin dashboard.

<aside>
    <strong>Base URL</strong>: <code>http://localhost:8000</code>
</aside>

## Base URL and versioning
All endpoints live under `/api/v1`. Send `Accept: application/json` with every request.

## Response format
Every response uses the same envelope:

```json
{ "success": true, "message": "Charging session started.", "data": { "charging_session": { } } }
```

Errors keep the envelope with `success: false`. Validation errors (422) add an `errors` object keyed by field.

| Status | Meaning |
|---|---|
| 401 | Missing or invalid token |
| 403 | Signed in but not allowed (missing permission, suspended account, not your resource) |
| 404 | Not found — also returned for records outside a station-bound staff member's station |
| 409 | Conflict — e.g. charging would run into another driver's reservation |
| 422 | Validation or business-rule failure (message explains which) |
| 429 | Too many attempts (admin login and 2FA are rate-limited) |
| 502 | Payment provider (Stripe) error |

## Authentication
Tokens are Laravel Sanctum bearer tokens: `Authorization: Bearer {token}`.

* **Drivers:** `POST /auth/login` (phone + password). If the phone is unverified or two-factor is on, the response has `requires_otp: true`; send the SMS code to `POST /auth/verify-otp` to get the token.
* **Dashboard staff:** `POST /admin/auth/login` (email + password) always emails a 6-digit code; `POST /admin/auth/verify-2fa` returns the token.

In this demo build SMS and email are written to `storage/logs/laravel.log` instead of being sent.

## Roles and permissions
Default roles: `super-admin` (everything), `support-staff`, `station-manager`, `ev-user`, plus custom roles. Admin endpoints list the permission they require (`resource.action`). Staff tied to a station see only that station's stations, chargers, sessions, reservations, tickets, payments and revenue.

## Pagination
Lists return Laravel's paginator inside `data`: the records are in `data.<name>.data`, with `current_page`, `last_page`, `per_page` and `total`. Use `?page=2`.

## The charging simulator
There is no real charger hardware (OCPP). A scheduler job ticks every 10 seconds and advances each active session:
actual power = MIN(charger kW, vehicle AC/DC max kW), energy = power × elapsed hours, SOC = start + energy ÷ battery × 100, cost = energy × price per kWh (AC $0.25, DC $0.40). It stops automatically at the target SOC; the charger then waits in `charging_completed` until staff confirm departure (overstay alert after a 15-minute grace period).

<aside>Code examples for each endpoint are in the dark panel on the right. "Try it out" sends real requests to the base URL.</aside>

