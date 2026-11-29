<?php

namespace Database\Seeders;

use App\Models\Charger;
use App\Models\ChargingSession;
use App\Models\Connector;
use App\Models\Payment;
use App\Models\Pricing;
use App\Models\Reservation;
use App\Models\Review;
use App\Models\Station;
use App\Models\SupportTicket;
use App\Models\TicketReply;
use App\Models\User;
use App\Models\Wallet;
use App\Models\WalletTransaction;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

class DemoDataSeeder extends Seeder
{
    protected const DAYS = 60;

    /** The approved vehicle dataset: make, model, year, battery kWh, AC max, DC max, connectors. */
    protected array $vehicles = [
        ['Tesla', 'Model 3', 2025, 75, 11, 250, ['Type 2', 'CCS2']],
        ['Tesla', 'Model Y', 2025, 75, 11, 250, ['Type 2', 'CCS2']],
        ['Volkswagen', 'ID.4', 2025, 77, 11, 135, ['Type 2', 'CCS2']],
        ['Hyundai', 'Ioniq 5', 2025, 84, 11, 235, ['Type 2', 'CCS2']],
        ['Kia', 'EV6', 2025, 84, 11, 240, ['Type 2', 'CCS2']],
        ['BMW', 'i4', 2025, 84, 11, 205, ['Type 2', 'CCS2']],
        ['Mercedes-Benz', 'EQE', 2025, 90, 11, 170, ['Type 2', 'CCS2']],
        ['Audi', 'Q4 e-tron', 2025, 82, 11, 135, ['Type 2', 'CCS2']],
        ['Nissan', 'Leaf', 2024, 40, 6.6, 46, ['Type 2', 'CHAdeMO']],
        ['Mitsubishi', 'Outlander PHEV', 2024, 20, 3.7, 22, ['Type 2', 'CHAdeMO']],
    ];

    protected array $names = [
        'Ahmad Haddad', 'Sara Khoury', 'Omar Najjar', 'Lina Saleh', 'Khaled Mansour', 'Rania Aziz',
        'Yousef Darwish', 'Maya Hamdan', 'Tarek Shami', 'Nour Kassab', 'Fadi Ibrahim', 'Hala Rahme',
        'Sami Barakat', 'Dana Jaber', 'Majd Sabbagh', 'Reem Halabi', 'Bassel Zein', 'Joud Masri',
        'Hadi Attar', 'Layal Nasser', 'Karim Sukkar', 'Aya Rifai', 'Nizar Qudsi', 'Tala Hijazi',
        'Rami Khalil', 'Salma Deeb', 'Wael Tarabishi', 'Farah Mahfouz', 'Ziad Kanaan', 'Yara Abboud',
    ];

    protected array $comments = [
        5 => ['Fast and reliable, will come back.', 'Clean station and friendly staff.', 'Charged exactly as expected.', 'Best DC chargers in the city.'],
        4 => ['Good experience overall.', 'Worked fine, parking was a bit tight.', 'Solid charging speed.'],
        3 => ['Average, had to wait for a free charger.', 'Okay, but the app showed the wrong availability.'],
        2 => ['Charging was slower than advertised.', 'Station was crowded.'],
        1 => ['Charger stopped halfway, had to restart.'],
    ];

    protected array $tickets = [
        ['charger', 'Charger stopped mid-session', 'The charger stopped at 60% and I had to start a new session.'],
        ['payment', 'Charged twice for one session', 'My card shows two charges for the same session.'],
        ['reservation', 'Reservation expired while I was on time', 'I arrived on time but my reservation was already expired.'],
        ['account', 'Cannot receive OTP code', 'The verification SMS never arrives on my phone.'],
        ['charger', 'Connector cable is damaged', 'The CCS2 cable at the station looks damaged.'],
        ['payment', 'Wallet top-up not showing', 'I topped up 50 USD but the balance did not change.'],
        ['other', 'Request: more stations in Aleppo', 'Please consider opening a station in Aleppo.'],
        ['reservation', 'How to change my reservation time?', 'I need to move my reservation to another hour.'],
        ['charger', 'Wrong power displayed', 'The app says 150 kW but my car charged at 135 kW.'],
        ['payment', 'Refund request', 'I was charged for a session that failed to start.'],
        ['account', 'Update my phone number', 'I changed my number and need to update my account.'],
        ['other', 'Parking blocked by non-EV car', 'A regular car was parked in the charging spot.'],
    ];

    protected array $walletBalances = [];

    public function run(): void
    {
        if (app()->isProduction()) {
            $this->command?->error('Demo data cannot be seeded in production.');

            return;
        }

        if (User::where('phone', 'like', '0944%')->exists()) {
            $this->command?->warn('Demo data already exists. Run "php artisan migrate:fresh --seed" and seed again to start over.');

            return;
        }

        mt_srand(2026);

        Model::withoutEvents(function () {
            $supportStaff = $this->seedStaff();
            $users = $this->seedUsers();
            $sessions = $this->seedSessions($users);
            $this->seedPayments($sessions);
            $this->seedReservations($users, $sessions);
            $this->seedReviewsAndFavorites($users, $sessions);
            $this->seedTickets($users, $sessions, $supportStaff);
            $this->seedLiveState($users);
        });

        $this->command?->info('Demo data seeded: '.count($this->names).' users, '.ChargingSession::count().' charging sessions.');
    }

    protected function seedStaff(): User
    {
        Role::findByName('support-staff', 'web')->syncPermissions([
            'tickets.view', 'tickets.update', 'users.view', 'sessions.view', 'reservations.view', 'payments.view',
        ]);
        Role::findByName('station-manager', 'web')->syncPermissions([
            'stations.view', 'stations.update', 'chargers.view', 'chargers.update', 'tickets.view',
            'sessions.view', 'sessions.update', 'reservations.view', 'reservations.update', 'reports.view',
        ]);

        $support = User::create(['full_name' => 'Lina Haddad', 'email' => 'support@ecarstations.test', 'password' => 'password']);
        $support->assignRole('support-staff');

        $manager = User::create([
            'full_name' => 'Omar Khatib',
            'email' => 'manager@ecarstations.test',
            'password' => 'password',
            'station_id' => Station::where('name', 'Damascus Downtown Hub')->value('id'),
        ]);
        $manager->assignRole('station-manager');

        // Demo staff are pre-verified so they can log in to the dashboard right away.
        User::whereIn('id', [$support->id, $manager->id])->update(['email_verified_at' => now()]);

        return $support;
    }

    protected function seedUsers(): array
    {
        $connectorIds = Connector::pluck('id', 'name');
        $password = Hash::make('password');
        $users = [];

        foreach ($this->names as $i => $name) {
            $joined = now()->subDays(mt_rand(1, self::DAYS + 30))->setTime(mt_rand(8, 22), mt_rand(0, 59));

            $user = User::create([
                'full_name' => $name,
                'phone' => sprintf('0944%06d', $i + 1),
                'password' => $password,
                'status' => $i % 14 === 13 ? 'suspended' : 'active',
            ]);
            $user->forceFill(['phone_verified_at' => $joined, 'created_at' => $joined, 'updated_at' => $joined])->save();
            $user->assignRole('ev-user');

            [$make, $model, $year, $battery, $ac, $dc, $plugs] = $this->vehicles[$i % count($this->vehicles)];

            $vehicle = $user->vehicles()->create([
                'manufacturer' => $make,
                'model' => $model,
                'year' => $year,
                'battery_capacity_kwh' => $battery,
                'ac_max_power_kw' => $ac,
                'dc_max_power_kw' => $dc,
                'is_default' => true,
            ]);
            $vehicle->connectors()->attach($connectorIds->only($plugs)->values());

            Wallet::create(['user_id' => $user->id, 'balance' => 0]);
            $this->walletBalances[$user->id] = 0.0;

            $users[] = $user->setRelation('vehicle', $vehicle->load('connectors'));
        }

        return $users;
    }

    protected function seedSessions(array $users): array
    {
        $chargers = Charger::with('chargingType')->get();
        $prices = Pricing::pluck('price_per_kwh', 'current');
        $sessions = [];

        for ($day = self::DAYS - 1; $day >= 0; $day--) {
            $date = now()->subDays($day);
            $progress = (self::DAYS - $day) / self::DAYS;
            $weekend = $date->isFriday() || $date->isSaturday() ? 1.3 : 1.0;
            $count = (int) round((2 + 6 * $progress) * $weekend * mt_rand(80, 120) / 100);

            for ($k = 0; $k < $count; $k++) {
                $user = $users[array_rand($users)];
                $vehicle = $user->vehicle;
                $charger = $chargers->whereIn('connector_id', $vehicle->connectors->pluck('id'))->random();
                $current = $charger->chargingType->current;

                $power = min((float) $charger->power_kw, (float) ($current === 'AC' ? $vehicle->ac_max_power_kw : $vehicle->dc_max_power_kw));
                $startSoc = mt_rand(10, 45);
                $targetSoc = mt_rand(70, 95);
                $energy = round($vehicle->battery_capacity_kwh * ($targetSoc - $startSoc) / 100, 2);
                $start = $date->copy()->setTime(mt_rand(6, 21), mt_rand(0, 59));
                $end = $start->copy()->addMinutes((int) ceil($energy / $power * 60));

                if ($end->isFuture()) {
                    continue;
                }

                $sessions[] = $this->record(new ChargingSession, [
                    'user_id' => $user->id,
                    'vehicle_id' => $vehicle->id,
                    'station_id' => $charger->station_id,
                    'charger_id' => $charger->id,
                    'start_time' => $start,
                    'end_time' => $end,
                    'departed_at' => $end->copy()->addMinutes(mt_rand(2, 14)),
                    'current_soc' => $targetSoc,
                    'start_soc' => $startSoc,
                    'target_soc' => $targetSoc,
                    'energy_consumed_kwh' => $energy,
                    'charging_power_kw' => $power,
                    'price_per_kwh' => $prices[$current],
                    'total_cost' => round($energy * $prices[$current], 2),
                    'status' => 'completed',
                ], $start);
            }
        }

        return $sessions;
    }

    protected function seedPayments(array $sessions): void
    {
        foreach ($sessions as $session) {
            $roll = mt_rand(1, 100);
            $method = $roll <= 45 ? 'wallet' : ($roll <= 75 ? 'stripe' : 'cash');
            $paidAt = $session->end_time->copy()->addMinutes(mt_rand(1, 20));

            if ($method === 'wallet') {
                $this->payFromWallet($session, $paidAt);
            } elseif ($method === 'stripe') {
                if (mt_rand(1, 100) <= 8) {
                    $this->record(new Payment, $this->paymentData($session, 'stripe', 'failed', 'pi_demo_'.Str::random(20)), $paidAt);
                    $paidAt = $paidAt->copy()->addMinutes(3);
                }
                $this->record(new Payment, $this->paymentData($session, 'stripe', 'paid', 'pi_demo_'.Str::random(20), $paidAt), $paidAt);
            } else {
                $pending = $session->end_time->gt(now()->subDays(2)) && mt_rand(0, 1);
                $this->record(new Payment, $this->paymentData($session, 'cash', $pending ? 'pending' : 'paid', null, $pending ? null : $paidAt), $paidAt);
            }
        }

        foreach ($this->walletBalances as $userId => $balance) {
            Wallet::where('user_id', $userId)->update(['balance' => round($balance, 2)]);
        }
    }

    protected function payFromWallet(ChargingSession $session, Carbon $paidAt): void
    {
        $wallet = Wallet::where('user_id', $session->user_id)->first();
        $cost = (float) $session->total_cost;

        if ($this->walletBalances[$session->user_id] < $cost) {
            $amount = max(50, ceil($cost / 25) * 25);
            $depositAt = $session->start_time->copy()->subMinutes(mt_rand(10, 120));
            $reference = 'pi_demo_'.Str::random(20);

            $this->record(new Payment, [
                'user_id' => $session->user_id,
                'type' => 'wallet_deposit',
                'amount' => $amount,
                'method' => 'stripe',
                'status' => 'paid',
                'transaction_reference' => $reference,
                'paid_at' => $depositAt,
            ], $depositAt);

            $this->walletBalances[$session->user_id] += $amount;
            $this->record(new WalletTransaction, [
                'wallet_id' => $wallet->id,
                'type' => 'deposit',
                'amount' => $amount,
                'balance_after' => $this->walletBalances[$session->user_id],
                'reference' => $reference,
            ], $depositAt);
        }

        $this->walletBalances[$session->user_id] -= $cost;
        $transaction = $this->record(new WalletTransaction, [
            'wallet_id' => $wallet->id,
            'type' => 'charging_payment',
            'amount' => $cost,
            'balance_after' => round($this->walletBalances[$session->user_id], 2),
            'reference' => "SESSION-{$session->id}",
        ], $paidAt);

        $this->record(new Payment, $this->paymentData($session, 'wallet', 'paid', "WTX-{$transaction->id}", $paidAt), $paidAt);
    }

    protected function paymentData(ChargingSession $session, string $method, string $status, ?string $reference, ?Carbon $paidAt = null): array
    {
        return [
            'user_id' => $session->user_id,
            'charging_session_id' => $session->id,
            'type' => 'charging',
            'amount' => $session->total_cost,
            'method' => $method,
            'status' => $status,
            'transaction_reference' => $reference,
            'paid_at' => $paidAt,
        ];
    }

    protected function seedReservations(array $users, array $sessions): void
    {
        foreach ($sessions as $session) {
            $roll = mt_rand(1, 100);

            if ($roll <= 25) {
                $reservation = $this->reservationFor($session->user_id, $session->vehicle_id, $session->charger_id, $session->start_time->copy()->subMinutes(mt_rand(0, 10)), 'completed');
                $session->update(['reservation_id' => $reservation->id]);
            } elseif ($roll <= 32) {
                $this->reservationFor($session->user_id, $session->vehicle_id, $session->charger_id, $session->start_time->copy()->addHours(3), 'expired');
            } elseif ($roll <= 37) {
                $this->reservationFor($session->user_id, $session->vehicle_id, $session->charger_id, $session->start_time->copy()->addHours(5), 'cancelled');
            }
        }

        $chargers = Charger::all();

        foreach (array_slice($users, 0, 8) as $i => $user) {
            $charger = $chargers->whereIn('connector_id', $user->vehicle->connectors->pluck('id'))->random();
            $start = now()->addDays(intdiv($i, 3) + 1)->setTime(9 + $i, 0);
            $this->reservationFor($user->id, $user->vehicle->id, $charger->id, $start, 'confirmed');
        }
    }

    protected function reservationFor(int $userId, int $vehicleId, int $chargerId, Carbon $start, string $status): Reservation
    {
        $createdAt = $status === 'confirmed' ? now()->subHours(mt_rand(1, 30)) : $start->copy()->subHours(mt_rand(2, 48));

        return $this->record(new Reservation, [
            'user_id' => $userId,
            'vehicle_id' => $vehicleId,
            'station_id' => Charger::find($chargerId)->station_id,
            'charger_id' => $chargerId,
            'start_time' => $start,
            'end_time' => $start->copy()->addMinutes([30, 60, 90][mt_rand(0, 2)]),
            'status' => $status,
        ], $createdAt);
    }

    protected function seedReviewsAndFavorites(array $users, array $sessions): void
    {
        $ratings = [5, 5, 5, 5, 5, 4, 4, 4, 3, 2];

        foreach ($sessions as $session) {
            if (mt_rand(1, 100) > 40) {
                continue;
            }

            $rating = $ratings[mt_rand(0, 9)];
            $reviewedAt = $session->end_time->copy()->addHours(mt_rand(1, 20));

            if ($reviewedAt->isFuture()) {
                continue;
            }

            $this->record(new Review, [
                'user_id' => $session->user_id,
                'station_id' => $session->station_id,
                'charging_session_id' => $session->id,
                'rating' => $rating,
                'comment' => mt_rand(1, 100) <= 70 ? $this->comments[$rating][array_rand($this->comments[$rating])] : null,
            ], $reviewedAt);
        }

        $stationIds = Station::pluck('id')->all();

        foreach ($users as $user) {
            $favorites = collect($stationIds)->shuffle()->take(mt_rand(0, count($stationIds)))->all();
            $user->favoriteStations()->syncWithoutDetaching($favorites);
        }
    }

    protected function seedTickets(array $users, array $sessions, User $supportStaff): void
    {
        $statuses = ['open', 'open', 'open', 'in_progress', 'in_progress', 'in_progress', 'resolved', 'resolved', 'resolved', 'closed', 'closed', 'open'];

        foreach ($this->tickets as $i => [$category, $subject, $description]) {
            $user = $users[($i * 7) % count($users)];
            $createdAt = now()->subDays(mt_rand(0, 25))->subHours(mt_rand(1, 12));
            $status = $statuses[$i];
            $session = $category === 'charger' ? collect($sessions)->firstWhere('user_id', $user->id) : null;

            $ticket = $this->record(new SupportTicket, [
                'user_id' => $user->id,
                'assigned_to' => $status === 'open' ? null : $supportStaff->id,
                'category' => $category,
                'subject' => $subject,
                'description' => $description,
                'station_id' => $session?->station_id,
                'charging_session_id' => $session?->id,
                'status' => $status,
                'closed_at' => $status === 'closed' ? $createdAt->copy()->addDays(2) : null,
            ], $createdAt);

            if ($status === 'open') {
                continue;
            }

            $this->record(new TicketReply, [
                'support_ticket_id' => $ticket->id,
                'user_id' => $supportStaff->id,
                'message' => 'Thanks for reaching out. We are looking into this and will update you shortly.',
                'is_staff' => true,
            ], $createdAt->copy()->addHours(3));

            if (in_array($status, ['resolved', 'closed'])) {
                $this->record(new TicketReply, [
                    'support_ticket_id' => $ticket->id,
                    'user_id' => $user->id,
                    'message' => 'Thank you, it is working now.',
                    'is_staff' => false,
                ], $createdAt->copy()->addDay());
            }
        }
    }

    protected function seedLiveState(array $users): void
    {
        $prices = Pricing::pluck('price_per_kwh', 'current');

        foreach (['DC-150-CCS' => 25, 'DC-100-CCS' => 12] as $code => $minutesAgo) {
            $charger = Charger::with('chargingType')->where('code', $code)->first();
            $user = collect($users)->first(fn ($u) => $u->vehicle->connectors->contains('id', $charger->connector_id)
                && ! ChargingSession::where('user_id', $u->id)->where('status', 'active')->exists());

            ChargingSession::create([
                'user_id' => $user->id,
                'vehicle_id' => $user->vehicle->id,
                'station_id' => $charger->station_id,
                'charger_id' => $charger->id,
                'start_time' => now()->subMinutes($minutesAgo),
                'start_soc' => 25,
                'target_soc' => 85,
                'current_soc' => 25,
                'charging_power_kw' => min((float) $charger->power_kw, (float) $user->vehicle->dc_max_power_kw),
                'price_per_kwh' => $prices[$charger->chargingType->current],
                'status' => 'active',
            ]);

            $charger->update(['status' => 'busy']);
        }

        Charger::where('code', 'AC-07-T2')->update(['status' => 'maintenance']);
    }

    protected function record(Model $model, array $attributes, Carbon $at): Model
    {
        $model->forceFill([...$attributes, 'created_at' => $at, 'updated_at' => $at])->save();

        return $model;
    }
}
