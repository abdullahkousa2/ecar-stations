# ECar Stations — Backend API

EV charging network management platform: a Laravel 13 REST API for the driver app and the admin dashboard, with a live charging simulator, reservations, wallet / cash / Stripe payments, Firebase push notifications, support tickets and reports.

## Highlights

- **Charging simulator** — no real hardware (OCPP); the scheduler ticks every 10 seconds, advancing SOC, energy and cost, and stops at the target SOC. Actual power = MIN(charger kW, vehicle AC/DC max).
- **Two sign-in flows** — drivers use phone + password with OTP verification (optional 2FA); dashboard staff use email + password with mandatory 2FA and email confirmation.
- **RBAC** with Spatie Permission (`super-admin`, `support-staff`, `station-manager`, `ev-user`, custom roles); staff can be scoped to one station.
- **Payments** — one payment record per session; wallet, cash (staff-confirmed) and Stripe card payments; refunds and audited wallet adjustments.
- **Notifications** — in-app inbox plus Firebase Cloud Messaging (HTTP v1) web push.

## Quick start

You need PHP 8.3+, Composer 2, Node.js 20.19+ and MySQL 8+ / MariaDB 10.4+ (XAMPP works). Then, in a terminal opened in this folder (on Windows you can also just double-click `start.bat`):

```bash
npm start
```

That one command does everything: the first time it installs the Composer and dashboard packages, creates `.env` and the app key, starts the XAMPP MySQL, creates the database, the tables and the demo data. Every time it runs the API (http://localhost:8000), the scheduler that drives the charging simulator and the React dashboard (http://localhost:5173), then opens the browser.

Sign in as `admin@ecarstations.test` / `password`. The 2FA code is printed in the same window as a `[codes]` line. Stop everything with Ctrl+C. Options (no browser, no demo data, API only, other ports, ...): `npm start -- --help`.

Prefer the step-by-step way? See the [installation guide](docs/03-Installation-Guide.docx), or:

```bash
composer install
cp .env.example .env          # Windows: copy .env.example .env
php artisan key:generate
php artisan app:install --demo   # tables + starting data + demo data (safe to run again)
composer dev                  # API + scheduler + dashboard (MySQL must be running; run "npm install" in ../dashboard once)
```

## Documentation

| Deliverable | Files |
|---|---|
| Database ERD + data dictionary | [`docs/01-Database-ERD.docx`](docs/01-Database-ERD.docx), diagrams in [`docs/erd/`](docs/erd/) |
| API documentation | [`docs/02-API-Documentation.docx`](docs/02-API-Documentation.docx), interactive reference at `http://localhost:8000/docs/index.html`, [Postman collection](docs/api/ECar-Stations.postman_collection.json), [OpenAPI spec](docs/api/openapi.yaml) |
| Installation guide | [`docs/03-Installation-Guide.docx`](docs/03-Installation-Guide.docx) |
| Deployment guide | [`docs/04-Deployment-Guide.docx`](docs/04-Deployment-Guide.docx) |

Each document has an English part and an Arabic part; PDF copies are in [`docs/pdf/`](docs/pdf/). Rebuild the API reference after changing the API with `php artisan docs:generate`.
