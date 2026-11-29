import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  BadgeCheck,
  BatteryCharging,
  CalendarClock,
  Car,
  Mail,
  Pencil,
  Phone,
  ShieldCheck,
  UserCheck,
  UserX,
  Wallet,
} from 'lucide-react'
import { Card, CardHeader } from '../../components/ui/Card'
import { StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Sheet } from '../../components/ui/Overlay'
import { Skeleton } from '../../components/ui/Skeleton'
import { DataTable } from '../../components/ui/DataTable'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ErrorState } from '../../components/ErrorState'
import { EmptyState } from '../../components/EmptyState'
import { Odometer } from '../../components/Odometer'
import { Avatar } from '../../components/Avatar'
import { EnergyField } from '../../components/EnergyField'
import { ConnectorGlyph } from '../../components/ConnectorGlyph'
import { WalletSheet } from '../wallets/WalletSheet'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { date, dateTime, money, number } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
const fmtMoney = (v) => money(v)

export default function UserDetail() {
  const t = useT()
  const { id } = useParams()
  const navigate = useNavigate()
  const { can } = useAuth()
  const [editOpen, setEditOpen] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)
  const [walletOpen, setWalletOpen] = useState(false)

  const query = useQuery({
    queryKey: ['users', 'detail', id],
    queryFn: () => unwrap(api.get(`/admin/users/${id}`)).then((d) => d.user),
  })
  const sessions = useQuery({
    queryKey: ['sessions', 'list', { user_id: id }],
    queryFn: () => unwrap(api.get('/admin/charging-sessions', { params: { user_id: id } })).then((d) => d.charging_sessions),
    enabled: can('sessions.view'),
  })

  const u = query.data
  const suspended = u?.status === 'suspended'
  const toggle = useApiMutation({
    mutationFn: () => unwrap(api.patch(`/admin/users/${id}/status`, { status: suspended ? 'active' : 'suspended' })),
    invalidate: [['users']],
    success: suspended ? t('{name} can use the app again', { name: u?.full_name }) : t('{name} is suspended and signed out', { name: u?.full_name }),
    onSuccess: () => setStatusOpen(false),
  })

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-[230px] rounded-3xl" />
        <Skeleton className="h-[260px] rounded-2xl" />
      </div>
    )
  }
  if (query.isError) {
    return (
      <Card>
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </Card>
    )
  }

  const sessionTotal = sessions.data?.total

  return (
    <div className="space-y-6">
      <Link to="/users" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg">
        <ArrowLeft className="rtl:-scale-x-100 size-4 transition-transform group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5" /> {t('All drivers')}
      </Link>

      {/* profile header */}
      <motion.section
        data-theme="dark"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease }}
        className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-[#050807] text-fg"
      >
        <EnergyField className="-z-10 opacity-40" density={0.3} />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_15%_40%,transparent,#050807_70%)]" />
        <div className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-center">
          <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.1 }}>
            <Avatar name={u.full_name} size={88} className={cn(suspended && 'grayscale')} />
          </motion.div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-[30px] leading-tight font-semibold tracking-tight text-white">{u.full_name}</h1>
              <StatusBadge status={u.status} />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-white/75">
              <span className="flex items-center gap-1.5">
                <Phone className="size-4" /> {u.phone ?? '—'}
                {u.phone_verified_at && <BadgeCheck className="size-4 text-volt" aria-label={t('Verified')} />}
              </span>
              <span className="flex items-center gap-1.5">
                <Mail className="size-4" /> {u.email ?? t('No email')}
              </span>
              {u.two_factor_enabled && (
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-volt" /> {t('Two-step sign-in on')}
                </span>
              )}
              <span className="text-white/55">{t('Joined {date}', { date: date(u.created_at) })}</span>
            </div>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Stat icon={BatteryCharging} value={u.charging_sessions_count} label={t('sessions')} />
              <Stat icon={CalendarClock} value={u.reservations_count} label={t('reservations')} />
              <Stat icon={Car} value={u.vehicles?.length ?? 0} label={t('vehicles')} />
              {can('payments.view') && (
                <button onClick={() => setWalletOpen(true)} className="text-start">
                  <Stat icon={Wallet} value={<Odometer value={Number(u.wallet?.balance ?? 0)} format={fmtMoney} />} label={t('wallet · open')} interactive />
                </button>
              )}
            </div>
          </div>
          {can('users.update') && (
            <div className="flex flex-wrap gap-2 lg:flex-col">
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                <Pencil className="size-4" /> {t('Edit details')}
              </Button>
              <Button variant={suspended ? 'primary' : 'ghost'} onClick={() => setStatusOpen(true)} className={cn(!suspended && 'text-bad hover:bg-bad-soft hover:text-bad')}>
                {suspended ? <UserCheck className="size-4" /> : <UserX className="size-4" />} {suspended ? t('Reactivate') : t('Suspend')}
              </Button>
            </div>
          )}
        </div>
      </motion.section>

      {/* vehicles */}
      <Card>
        <CardHeader title={t('Vehicles')} subtitle={t('Charging power is limited by each car’s own AC/DC maximum')} />
        <div className="p-5">
          {u.vehicles?.length ? (
            <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.07 } } }} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {u.vehicles.map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </motion.div>
          ) : (
            <EmptyState icon={Car} title={t('No vehicles yet')} description={t('The driver adds vehicles in the app.')} />
          )}
        </div>
      </Card>

      {/* recent sessions */}
      {can('sessions.view') && (
        <Card spotlight={false}>
          <CardHeader
            title={t('Recent charging')}
            subtitle={sessions.data ? (sessionTotal === 1 ? t('1 session in total') : t('{count} sessions in total', { count: sessionTotal })) : ' '}
          />
          <div className="mt-3">
            <DataTable
              loading={sessions.isLoading}
              rows={sessions.data?.data.slice(0, 8)}
              onRowClick={(s) => navigate(`/sessions/${s.id}`)}
              empty={<EmptyState icon={BatteryCharging} title={t('No charging yet')} />}
              columns={[
                { key: 'id', header: t('Session'), cell: (s) => <span className="font-display font-semibold text-fg">#{s.id}</span> },
                { key: 'when', header: t('Started'), cell: (s) => <span className="whitespace-nowrap text-muted">{dateTime(s.start_time)}</span> },
                { key: 'where', header: t('Where'), cell: (s) => <span className="text-fg">{s.station?.name} · {s.charger?.code}</span> },
                { key: 'energy', header: t('Energy'), align: 'right', cell: (s) => <span className="text-fg tabular">{number(s.energy_consumed_kwh)} kWh</span> },
                { key: 'cost', header: t('Cost'), align: 'right', cell: (s) => <span className="font-semibold text-fg tabular">{money(s.total_cost)}</span> },
                { key: 'status', header: t('Status'), cell: (s) => <StatusBadge status={s.payment_status ?? s.status} /> },
              ]}
            />
          </div>
        </Card>
      )}

      <EditDriverSheet open={editOpen} onClose={() => setEditOpen(false)} user={u} />
      <WalletSheet user={walletOpen ? u : null} onClose={() => setWalletOpen(false)} />
      <ConfirmDialog
        open={statusOpen}
        onClose={() => setStatusOpen(false)}
        onConfirm={() => toggle.mutate()}
        loading={toggle.isPending}
        tone={suspended ? 'default' : 'danger'}
        icon={suspended ? UserCheck : UserX}
        title={suspended ? t('Reactivate {name}?', { name: u.full_name }) : t('Suspend {name}?', { name: u.full_name })}
        description={
          suspended
            ? t('They can sign in to the app and charge again.')
            : t('They are signed out everywhere and can’t sign in, charge or book until you reactivate them.')
        }
        confirmLabel={suspended ? t('Reactivate') : t('Suspend driver')}
      />
    </div>
  )
}

function Stat({ icon: Icon, value, label, interactive }) {
  return (
    <motion.span
      whileHover={{ y: -2 }}
      className={cn(
        'flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.07] px-3.5 py-2 backdrop-blur-md',
        interactive && 'cursor-pointer hover:border-volt/50',
      )}
    >
      <Icon className="size-4 text-volt" />
      <span className="font-display text-lg leading-none font-semibold text-white">{value}</span>
      <span className="text-xs font-medium text-white/65">{label}</span>
    </motion.span>
  )
}

function VehicleCard({ vehicle: v }) {
  const t = useT()
  const [hover, setHover] = useState(false)
  const ac = Number(v.ac_max_power_kw ?? 0)
  const dc = Number(v.dc_max_power_kw ?? 0)
  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease } } }}
      onHoverStart={() => setHover(true)}
      onHoverEnd={() => setHover(false)}
      className="rounded-2xl border border-line bg-surface-2/50 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="font-display text-base font-semibold text-fg">
            {v.manufacturer} {v.model}
          </div>
          <div className="text-xs text-muted">
            {v.year ?? ''} · {t('{kwh} kWh battery', { kwh: number(v.battery_capacity_kwh) })}
          </div>
        </div>
        {!!v.is_default && <span className="rounded-md bg-volt-soft px-2 py-0.5 text-[11px] font-bold text-volt-strong dark:text-volt">{t('Default')}</span>}
      </div>
      <div className="mt-4 space-y-2">
        <PowerBar label={t('AC max')} value={ac} max={250} tone="volt" />
        <PowerBar label={t('DC max')} value={dc} max={250} tone="surge" />
      </div>
      <div className="mt-4 flex items-center gap-2 border-t border-line pt-3">
        {v.connectors?.map((c) => (
          <span key={c.id} className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2 py-1 text-xs font-semibold text-fg" title={c.name}>
            <ConnectorGlyph name={c.name} size={18} animate={hover} className="text-muted" /> {c.name}
          </span>
        ))}
      </div>
    </motion.div>
  )
}

function PowerBar({ label, value, max, tone }) {
  return (
    <div className="flex items-center gap-3 text-xs">
      <span className="w-14 shrink-0 text-muted">{label}</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
        <motion.div
          className={cn('h-full rounded-full', tone === 'surge' ? 'bg-surge' : 'bg-volt')}
          initial={{ width: 0 }}
          animate={{ width: `${Math.min(100, (value / max) * 100)}%` }}
          transition={{ duration: 0.9, ease, delay: 0.2 }}
        />
      </div>
      <span className="w-14 shrink-0 text-end font-semibold text-fg tabular">{value ? `${number(value)} kW` : '—'}</span>
    </div>
  )
}

function EditDriverSheet({ open, onClose, user }) {
  const t = useT()
  const [form, setForm] = useState({ full_name: '', phone: '', email: '' })
  useEffect(() => {
    if (open) setForm({ full_name: user.full_name ?? '', phone: user.phone ?? '', email: user.email ?? '' })
  }, [open, user])
  const phoneChanged = form.phone !== (user.phone ?? '')

  const save = useApiMutation({
    mutationFn: () => unwrap(api.patch(`/admin/users/${user.id}`, { ...form, email: form.email || null })),
    invalidate: [['users']],
    success: t('Driver details saved'),
    onSuccess: onClose,
  })

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('Edit {name}', { name: user.full_name })}
      description={t('Support can correct a driver’s details. Passwords are only changed by the driver.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="driver-form" loading={save.isPending}>
            {t('Save changes')}
          </Button>
        </>
      }
    >
      <form
        id="driver-form"
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
      >
        <Input label={t('Full name')} value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} error={save.errors.full_name} data-autofocus />
        <Input
          label={t('Phone')}
          icon={Phone}
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          error={save.errors.phone}
          hint={phoneChanged ? t('The driver will confirm the new number with a one-time code at their next sign-in.') : undefined}
        />
        <Input label={t('Email')} icon={Mail} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={save.errors.email} />
      </form>
    </Sheet>
  )
}
