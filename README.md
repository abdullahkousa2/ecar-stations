<div align="center">

# ⚡ ECar Stations

**A full platform for running an EV charging network: a Laravel API, a live charging simulator, and a React control center for staff and drivers.**

![Laravel](https://img.shields.io/badge/Laravel-13-FF2D20?logo=laravel&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-8.3+-777BB4?logo=php&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL_/_MariaDB-4479A1?logo=mysql&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-test_mode-635BFF?logo=stripe&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Cloud_Messaging-FFCA28?logo=firebase&logoColor=black)

<img src="screenshots/03-overview.webp" alt="ECar Stations control center overview" width="900">

</div>

---

Drivers find a station, reserve a charger, plug in, watch their battery fill up live, and pay with their wallet, cash or a card. Staff run the whole network from one dashboard: stations on a map, chargers, prices, payments and refunds, support tickets, roles and permissions, and reports.

There is no real charger hardware behind it. Instead, a **charging simulator** plays the part of the charger using the real formulas, ticks every 10 seconds, and stops the session by itself when the car reaches its target battery level.

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [How the charging simulator works](#how-the-charging-simulator-works)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Demo accounts](#demo-accounts)
- [Project structure](#project-structure)
- [API and documentation](#api-and-documentation)
- [Known limitations](#known-limitations)

## Screenshots

| Live charging session | Stations on the map |
|---|---|
| <img src="screenshots/04-live-session.webp" alt="Live charging session"> | <img src="screenshots/05-stations-map.webp" alt="Stations list with map"> |
| **Two-step sign-in for staff** | **Chargers with live status** |
| <img src="screenshots/02-two-step-code.webp" alt="Two-step sign-in"> | <img src="screenshots/06-chargers.webp" alt="Chargers"> |
| **Roles and permission matrix** | **Reports** |
| <img src="screenshots/07-roles.webp" alt="Roles and permissions"> | <img src="screenshots/08-reports.webp" alt="Reports"> |
| **Driver area: find a charger** | **Driver area: live charging** |
| <img src="screenshots/10-driver-stations.webp" alt="Driver stations page"> | <img src="screenshots/11-driver-live-charging.webp" alt="Driver live charging page"> |
| **Full Arabic, right to left** | **Staff sign-in** |
| <img src="screenshots/09-overview-arabic.webp" alt="Dashboard in Arabic"> | <img src="screenshots/01-login.webp" alt="Staff sign-in page"> |

## Features

### Charging
- Live simulator: power, energy, battery % (SOC) and cost update every 10 seconds, with auto-stop at the target.
- Real rules before a session starts: the car must support the charger's connector, actual power is `MIN(charger kW, car's AC or DC max)`, and a session can't run into someone else's reservation.
- After charging, the charger waits in `charging_completed` until staff confirm the car has left. Past a 15-minute grace period, the driver and the station staff get an alert.
- Reservations with overlap checks, automatic no-show expiry, and a reminder 30 minutes before.

### Accounts and security
- Drivers sign in with phone and password, verified by a one-time code. Staff sign in with email and password plus a mandatory emailed 2FA code.
- Laravel Sanctum tokens. Changing a password or disabling an account revokes tokens immediately.
- Role-based access with Spatie Permission: 37 permissions in a `resource.action` pattern, four default roles plus custom roles built in the dashboard.
- Station scoping: a station manager only ever sees their own station's chargers, sessions, payments and numbers. This is enforced at the query level, not just hidden in the UI.

### Payments
- One payment record per finished session, paid by wallet, cash (confirmed by staff) or card through Stripe.
- Card payments are confirmed only by Stripe's signed webhook, never by the client. Idempotency keys and row locks prevent double charges.
- Refunds (back to the card, or to the wallet) and audited wallet adjustments that record which admin made them and why.

### Dashboard (React)
- 16 staff pages, including a live overview, sessions with a real-time battery ring, stations on an OpenStreetMap map with click-to-place locations, a permission matrix, a support inbox and reports with CSV export.
- A separate **driver area** at `/driver`: find a station, start charging with a cost and time estimate, watch it live, pay, rate the station, reserve, and manage the wallet, cars and support tickets.
- English and Arabic with a full right-to-left layout, dark and light themes, and a `Ctrl+K` command palette.
- Web push notifications through Firebase Cloud Messaging, plus an in-app notification inbox.

## How the charging simulator works

```text
actual power    = MIN(charger power, vehicle AC or DC max)
required energy = battery kWh × (target SOC − start SOC) / 100
energy so far   = actual power × hours since start      (capped at required energy)
current SOC     = start SOC + energy so far / battery kWh × 100
cost            = energy so far × price per kWh         (price copied into the session at start)
```

The scheduler runs `charging:tick` every 10 seconds. Each tick recalculates every active session **from the clock** instead of adding small steps, so values never drift and catch up on their own if the scheduler pauses. When the energy reaches the requirement, the session completes at the exact calculated end time, the charger moves to `charging_completed`, and a pending payment is opened.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        A[Staff dashboard<br/>React + Vite]
        B[Driver area<br/>/driver]
    end
    subgraph Laravel["Laravel 13 API"]
        R[routes/api.php<br/>auth:sanctum + permission middleware]
        S[Services<br/>Charging, Payment, Wallet,<br/>Reservation, Notification]
        D[(MySQL / MariaDB)]
        Q[Scheduler<br/>charging:tick every 10 s<br/>reservations:sync, overstays]
    end
    A -->|/api/v1| R
    B -->|/api/v1| R
    R --> S --> D
    Q --> S
    S -->|PaymentIntents, refunds| Stripe[(Stripe)]
    Stripe -->|signed webhook| R
    S -->|HTTP v1 push| FCM[(Firebase Cloud Messaging)]
```

Controllers stay thin. Every business rule lives in a service class, so the same rule applies whether a request comes from the driver area, the staff dashboard, the scheduler or the `demo:live` command.

## Tech stack

| Layer | Tools |
|---|---|
| API | Laravel 13, PHP 8.3, Sanctum, Spatie Permission, stripe-php, google/auth |
| Database | MySQL 8 or MariaDB 10.4+ (XAMPP works) |
| Dashboard | React 19, Vite 8, Tailwind CSS 4, React Router, TanStack Query, axios |
| UI | Motion, Recharts, Leaflet + OpenStreetMap, Sonner, Lucide icons |
| Integrations | Stripe (test mode), Firebase Cloud Messaging (HTTP v1 + web push) |
| Docs | Scribe (interactive API reference), Postman collection, OpenAPI spec |

## Getting started

You need **PHP 8.3+**, **Composer 2**, **Node.js 20.19+** and **MySQL 8 or MariaDB 10.4+**. On Windows, XAMPP covers the database.

### One command

```bash
git clone https://github.com/abdullahkousa2/ecar-stations.git
cd ecar-stations/backend
npm start          # Windows: or double-click start.bat
```

The launcher installs the PHP and dashboard packages on the first run, creates `.env` and the app key, starts XAMPP's MySQL, and builds the database with demo data (30 drivers and 60 days of activity). Then it starts the API, the scheduler and the dashboard together:

- Dashboard: http://localhost:5173
- Driver area: http://localhost:5173/driver/login
- API: http://localhost:8000/api/v1
- API reference: http://localhost:8000/docs/index.html

Run `npm start -- --help` for options (no browser, no demo data, API only, other ports, start some live sessions with `--live`).

### Step by step

```bash
cd backend
composer install
cp .env.example .env            # Windows: copy .env.example .env
php artisan key:generate
php artisan app:install --demo  # tables + starting data + demo data (safe to run again)

cd ../dashboard
npm install

cd ../backend
composer dev                    # API + scheduler + dashboard together
```

### Sign-in codes in local mode

There is no SMS or email gateway in development, so codes are delivered locally:

- In Chrome, the code arrives as a **Windows (or macOS) notification** once you allow notifications for the site.
- If notifications are blocked, a clearly labelled **simulated SMS / email** pop-up shows the code with a *Use code* button.
- Every code is also printed in the launcher window as a green `[codes]` line.

These only exist when `APP_ENV=local`. Outside local mode the API never returns a code.

### Optional integrations

- **Stripe:** set `STRIPE_SECRET` and `STRIPE_WEBHOOK_SECRET` in `backend/.env`, then forward webhooks with `stripe listen --forward-to localhost:8000/api/v1/stripe/webhook`. Without a key, wallet and cash payments still work and card payments answer 503.
- **Firebase push:** put a service-account JSON at `backend/storage/app/firebase/service-account.json` (git-ignored) and fill the `VITE_FIREBASE_*` values in `dashboard/.env`. Web push works in Chrome and Firefox.

## Demo accounts

All demo passwords are `password`.

| Role | Sign in with | What they see |
|---|---|---|
| Super admin | `admin@ecarstations.test` | Everything |
| Support staff | `support@ecarstations.test` | Tickets, with view-only access to drivers, sessions, reservations and payments |
| Station manager | `manager@ecarstations.test` | Only Damascus Downtown Hub: its chargers, sessions, reservations and reports |
| Driver | `0944000003` (any of `0944000001` to `0944000030`) | The driver area at `/driver` |

Drivers `0944000014` and `0944000028` are suspended on purpose, to show that a suspended account is refused.

## Project structure

```text
.
├── backend/                    Laravel API
│   ├── app/
│   │   ├── Services/           business rules: charging, payments, wallet, reservations, notifications
│   │   ├── Http/Controllers/Api/
│   │   ├── Models/Scopes/      station scoping for staff tied to one station
│   │   └── Console/Commands/   charging:tick, reservations:sync, flag-overstays, demo:live, app:install
│   ├── database/               migrations and seeders (dataset + demo data)
│   ├── routes/api.php          about 114 routes, each admin route guarded by a permission
│   ├── routes/console.php      the scheduler
│   ├── docs/                   ERD, API, installation and deployment guides (English + Arabic)
│   └── scripts/dev.mjs         the one-command launcher
├── dashboard/                  React control center
│   └── src/
│       ├── pages/              staff pages
│       ├── driver/             driver area (own login, token and pages)
│       ├── components/         shared UI, maps, live charging ring
│       └── i18n/ar/            Arabic dictionaries
└── screenshots/
```

## API and documentation

- **Interactive API reference:** http://localhost:8000/docs/index.html (generated by Scribe, with Try It Out)
- **Postman collection:** [`backend/docs/api/ECar-Stations.postman_collection.json`](backend/docs/api/ECar-Stations.postman_collection.json)
- **OpenAPI spec:** [`backend/docs/api/openapi.yaml`](backend/docs/api/openapi.yaml)
- **Written guides** (English and Arabic, Word + PDF) in [`backend/docs`](backend/docs):
  - Database ERD and data dictionary
  - API documentation
  - Installation guide
  - Deployment guide (Ubuntu, Nginx, PHP-FPM, MySQL, one cron line for the scheduler)

Every response has the same shape, `{ success, message, data }` on success and `{ success: false, message, errors }` on failure.

## Known limitations

This is a course capstone, and a few things were left out on purpose or kept simple:

- No mobile app and no real charger hardware (OCPP). Both are out of scope in the requirements, which is why the simulator exists.
- Maps use OpenStreetMap instead of Google Maps, which needs a billing account.
- SMS and email are not actually sent. They are logged, and simulated in local mode as described above.
- Each charger has one connector.
- There are no automated tests in the repository. The flows were checked with scripted end-to-end runs during development.
- The driver area is English only. The staff dashboard is fully bilingual.

## Credits

Built by [@abdullahkousa2](https://github.com/abdullahkousa2) as a capstone project.

Photos are from [Unsplash](https://unsplash.com) and [Pexels](https://www.pexels.com) and are credited on screen. Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
