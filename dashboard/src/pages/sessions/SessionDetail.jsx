import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import {
  ArrowLeft,
  BatteryFull,
  CalendarCheck,
  Car,
  CarFront,
  CircleDollarSign,
  CircleStop,
  Flag,
  Gauge,
  Hourglass,
  MapPin,
  Phone,
  PlayCircle,
  PlugZap,
  Timer,
  Zap,
} from 'lucide-react'
import { Card, CardHeader } from '../../components/ui/Card'
import { StatusBadge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Skeleton } from '../../components/ui/Skeleton'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ErrorState } from '../../components/ErrorState'
import { SocRing } from '../../components/SocRing'
import { Odometer } from '../../components/Odometer'
import { LoadWave } from '../../components/LoadWave'
import { EnergyField } from '../../components/EnergyField'
import { SocTimeline } from './SocTimeline'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { useNow } from '../../lib/hooks'
import { clock, dateTime, duration, money, number, time, titleCase } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
const fmt2 = (v) => Number(v).toFixed(2)
const fmtMoney = (v) => money(v)
const fmtSoc = (v) => Number(v).toFixed(1)
const PAYMENT_TITLE = { pending: 'Payment pending', failed: 'Payment failed', refunded: 'Payment refunded' }

/** Fill the {placeholders} of a translated sentence with React nodes, so a value can be bold inside one sentence. */
const fill = (text, nodes) => text.split(/\{(\w+)\}/g).map((part, i) => (i % 2 ? <Fragment key={i}>{nodes[part]}</Fragment> : part))

/**
 * Live view of one charging session. The simulator's maths is deterministic
 * (energy = power × elapsed time, capped at the energy needed for the target),
 * so between server polls the page recomputes SOC, energy and cost every second —
 * the same numbers the server would return — and polls every 5 s to catch
 * auto-stop / staff stop.
 */
export default function SessionDetail() {
  const t = useT()
  const { id } = useParams()
  const { can } = useAuth()
  const [stopOpen, setStopOpen] = useState(false)
  const [justFinished, setJustFinished] = useState(false)

  const query = useQuery({
    queryKey: ['sessions', 'detail', id],
    queryFn: () => unwrap(api.get(`/admin/charging-sessions/${id}`)).then((d) => d.charging_session),
    refetchInterval: (q) => (q.state.data?.status === 'active' ? 5_000 : false),
  })
  const s = query.data
  const active = s?.status === 'active'
  const now = useNow(1000, active)
  const live = useLiveReading(s, query.dataUpdatedAt, now)

  // Celebrate the moment the simulator auto-stops the session while we watch.
  const prevStatus = useRef(null)
  useEffect(() => {
    if (prevStatus.current === 'active' && s?.status === 'completed') {
      setJustFinished(true)
      const reached = Number(s.current_soc) >= Number(s.target_soc) - 0.05
      toast.success(
        reached
          ? t('Session #{id} reached {target}% — charging stopped automatically', { id: s.id, target: Math.round(s.target_soc) })
          : t('Session #{id} has ended', { id: s.id }),
      )
      setTimeout(() => setJustFinished(false), 2600)
    }
    prevStatus.current = s?.status ?? null
  }, [s, t])

  const stop = useApiMutation({
    mutationFn: () => unwrap(api.post(`/admin/charging-sessions/${id}/stop`)),
    invalidate: [['sessions'], ['chargers'], ['station'], ['dashboard']],
    success: t('Session #{id} stopped', { id }),
    onSuccess: () => setStopOpen(false),
  })

  if (query.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-[340px] rounded-3xl" />
        <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <Skeleton className="h-[320px] rounded-2xl" />
          <Skeleton className="h-[320px] rounded-2xl" />
        </div>
      </div>
    )
  }
  if (query.isError) {
    return (
      <Card>
        <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} />
      </Card>
    )
  }

  const reachedTarget = Number(s.current_soc) >= Number(s.target_soc) - 0.05
  const payment = s.payments?.find((p) => p.status === 'paid') ?? s.payments?.[0]

  return (
    <div className="space-y-6">
      <Link to="/sessions" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg">
        <ArrowLeft className="rtl:-scale-x-100 size-4 transition-transform group-hover:-translate-x-0.5" /> {t('All sessions')}
      </Link>

      {/* ---------- live hero ---------- */}
      <motion.section
        data-theme="dark"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease }}
        className="relative isolate overflow-hidden rounded-3xl border border-white/10 bg-[#050807] text-fg shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)]"
      >
        <EnergyField className={cn('-z-10', active ? 'opacity-80' : 'opacity-30')} density={active ? 0.7 : 0.25} />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_50%,transparent_10%,#050807_70%)]" />

        <div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[auto_1fr] lg:items-center">
          <div className="relative mx-auto">
            <SocRing value={live.soc} target={s.target_soc} size={232} stroke={14} charging={active} />
            <AnimatePresence>
              {justFinished && (
                <motion.span
                  className="pointer-events-none absolute inset-0 rounded-full border-4 border-volt"
                  initial={{ scale: 0.8, opacity: 1 }}
                  animate={{ scale: 1.6, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.4, ease: 'easeOut', repeat: 1 }}
                />
              )}
            </AnimatePresence>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-[30px] leading-tight font-semibold tracking-tight text-white sm:text-[36px]">{t('Session #{id}', { id: s.id })}</h1>
              <StatusBadge status={s.status} />
              {!active && s.status === 'completed' && (
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-white/80">
                  {reachedTarget ? t('Target reached — auto-stop') : t('Stopped before target')}
                </span>
              )}
            </div>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/70">
              <span className="flex items-center gap-1.5">
                <Car className="size-4" /> {s.user?.full_name} · {s.vehicle?.manufacturer} {s.vehicle?.model}
              </span>
              <span className="flex items-center gap-1.5">
                <PlugZap className="size-4" /> {s.station?.name} · {s.charger?.code}
              </span>
            </p>

            <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
              <LiveMetric icon={Gauge} label={t('Power')} value={<Odometer value={Number(s.charging_power_kw)} format={(v) => number(v)} />} unit="kW" />
              <LiveMetric icon={Zap} label={t('Energy')} value={<Odometer value={live.energy} format={fmt2} fast={active} />} unit="kWh" />
              <LiveMetric icon={CircleDollarSign} label={t('Cost')} value={<Odometer value={live.cost} format={fmtMoney} fast={active} />} />
              <LiveMetric
                icon={Timer}
                label={active ? t('Elapsed') : t('Duration')}
                value={active ? <span className="tabular">{clock(live.elapsedSec)}</span> : duration(s.duration_minutes)}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {active && live.remainingSec != null && (
                <>
                  <Chip icon={Hourglass}>
                    <span>
                      {fill(t('{time} to {target}%'), {
                        time: <b className="tabular">{clock(live.remainingSec)}</b>,
                        target: Math.round(s.target_soc),
                      })}
                    </span>
                  </Chip>
                  <Chip icon={Flag}>
                    <span>{fill(t('Auto-stop at {time}'), { time: <b>{time(now + live.remainingSec * 1000)}</b> })}</span>
                  </Chip>
                </>
              )}
              <Chip icon={BatteryFull}>
                {Number(s.start_soc).toFixed(0)}% <span className="inline-block rtl:-scale-x-100">→</span> <b className="tabular">{fmtSoc(live.soc)}%</b>
                {s.vehicle?.battery_capacity_kwh && (
                  <span className="text-white/55">· {t('{kwh} kWh pack', { kwh: number(s.vehicle.battery_capacity_kwh) })}</span>
                )}
              </Chip>
              <Chip icon={CircleDollarSign}>{t('{price} per kWh', { price: money(s.price_per_kwh) })}</Chip>
              {active && can('sessions.update') && (
                <Button variant="danger" size="sm" className="ms-auto" onClick={() => setStopOpen(true)}>
                  <CircleStop className="size-4" /> {t('Stop session')}
                </Button>
              )}
            </div>
          </div>
        </div>
        <div className="h-20">
          <LoadWave level={active ? Math.min(1, Number(s.charging_power_kw) / 200) : 0} />
        </div>
      </motion.section>

      {/* ---------- chart + timeline ---------- */}
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader
            title={t('Battery over time')}
            subtitle={active ? t('Constant power, so the charge rises in a straight line until the auto-stop') : t('How the battery filled during this session')}
          />
          <div className="px-3 pt-2 pb-4">
            <SocTimeline
              startTime={s.start_time}
              endTime={s.end_time}
              startSoc={Number(s.start_soc)}
              currentSoc={live.soc}
              targetSoc={Number(s.target_soc)}
              etaMs={live.remainingSec != null ? now + live.remainingSec * 1000 : null}
              nowMs={now}
              active={active}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title={t('Timeline')} />
          <Timeline session={s} reachedTarget={reachedTarget} payment={payment} />
        </Card>
      </div>

      {/* ---------- people + payment ---------- */}
      <div className="grid gap-4 lg:grid-cols-3">
        <InfoCard title={t('Driver')} icon={Car}>
          <Row label={t('Name')} value={s.user?.full_name} />
          <Row label={t('Phone')} value={s.user?.phone} icon={Phone} />
          <Row label={t('Vehicle')} value={`${s.vehicle?.manufacturer ?? ''} ${s.vehicle?.model ?? ''}`} />
        </InfoCard>
        <InfoCard title={t('Where')} icon={MapPin}>
          <Row label={t('Station')} value={<Link to={`/stations/${s.station_id}`} className="font-semibold text-fg underline-offset-2 hover:underline">{s.station?.name}</Link>} />
          <Row label={t('Charger')} value={s.charger?.code} />
          <Row label={t('Actual power')} value={t('{kw} kW — the lower of charger and car limits', { kw: number(s.charging_power_kw) })} />
        </InfoCard>
        <InfoCard title={t('Payment')} icon={CircleDollarSign}>
          {s.payments?.length ? (
            s.payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 py-1.5">
                <div>
                  <div className="font-semibold text-fg">{money(p.amount)}</div>
                  <div className="text-xs text-muted">{p.method ? t(titleCase(p.method)) : t('Not paid yet')}{p.paid_at ? ` · ${dateTime(p.paid_at)}` : ''}</div>
                </div>
                <StatusBadge status={p.status} />
              </div>
            ))
          ) : (
            <p className="text-sm text-muted">{active ? t('A payment is created when the session ends.') : t('No payment recorded.')}</p>
          )}
        </InfoCard>
      </div>

      <ConfirmDialog
        open={stopOpen}
        onClose={() => setStopOpen(false)}
        onConfirm={() => stop.mutate()}
        loading={stop.isPending}
        icon={CircleStop}
        title={t('Stop session #{id} now?', { id: s.id })}
        description={fill(t('Charging ends at {soc} and the driver is billed {cost} for {kwh} kWh. The charger then waits for the car to leave.'), {
          soc: <b className="text-fg">{fmtSoc(live.soc)}%</b>,
          cost: <b className="text-fg">{money(live.cost)}</b>,
          kwh: fmt2(live.energy),
        })}
        confirmLabel={t('Stop charging')}
      />
    </div>
  )
}

/** Client-side replica of ChargingSessionService::evaluate(), anchored to the last server reading. */
function useLiveReading(s, fetchedAt, now) {
  return useMemo(() => {
    if (!s) return { soc: 0, energy: 0, cost: 0, elapsedSec: 0, remainingSec: null }
    const start = new Date(s.start_time).getTime()
    const power = Number(s.charging_power_kw)
    const capacity = Number(s.vehicle?.battery_capacity_kwh)
    const price = Number(s.price_per_kwh)
    const startSoc = Number(s.start_soc)
    const target = Number(s.target_soc)

    if (s.status !== 'active' || !power || !capacity) {
      return {
        soc: Number(s.current_soc ?? startSoc),
        energy: Number(s.energy_consumed_kwh),
        cost: Number(s.total_cost),
        elapsedSec: s.end_time ? (new Date(s.end_time).getTime() - start) / 1000 : (now - start) / 1000,
        remainingSec: null,
      }
    }

    // The server computed energy at the moment it answered; anchor our clock to it
    // so a skewed PC clock can't drift the numbers.
    const serverElapsedMs = (Number(s.energy_consumed_kwh) / power) * 3_600_000
    const offset = serverElapsedMs - (fetchedAt - start)
    const elapsedMs = Math.max(0, now - start + offset)
    const required = (capacity * (target - startSoc)) / 100
    const energy = Math.min((power * elapsedMs) / 3_600_000, required)
    const soc = Math.min(startSoc + (energy / capacity) * 100, target)
    return {
      soc,
      energy,
      cost: energy * price,
      elapsedSec: elapsedMs / 1000,
      remainingSec: Math.max(0, ((required - energy) / power) * 3600),
    }
  }, [s, fetchedAt, now])
}

function LiveMetric({ icon: Icon, label, value, unit }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3 backdrop-blur-md">
      <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.12em] text-white/60 uppercase">
        <Icon className="size-3.5 text-volt" /> {label}
      </div>
      <div className="mt-1.5 font-display text-2xl leading-none font-semibold text-white">
        {value}
        {unit && <span className="ms-1 text-sm font-semibold text-white/55">{unit}</span>}
      </div>
    </div>
  )
}

function Chip({ icon: Icon, children }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs text-white/80 backdrop-blur-md">
      <Icon className="size-3.5 text-volt" /> {children}
    </span>
  )
}

function Timeline({ session: s, reachedTarget, payment }) {
  const t = useT()
  const events = [
    s.reservation_id && { icon: CalendarCheck, title: t('From reservation #{id}', { id: s.reservation_id }), at: null, tone: 'info' },
    {
      icon: PlayCircle,
      title: t('Charging started'),
      at: s.start_time,
      detail: t('{soc}% battery · {kw} kW', { soc: Number(s.start_soc).toFixed(0), kw: number(s.charging_power_kw) }),
      tone: 'volt',
    },
    s.status === 'active' && { icon: Zap, title: t('Charging now'), at: null, detail: t('The simulator adds energy every 10 seconds'), tone: 'volt', live: true },
    s.end_time && {
      icon: reachedTarget ? Flag : CircleStop,
      title: reachedTarget ? t('Reached {target}% — auto-stop', { target: Math.round(s.target_soc) }) : t('Stopped before the target'),
      at: s.end_time,
      detail: `${number(s.energy_consumed_kwh)} kWh · ${money(s.total_cost)}`,
      tone: 'ok',
    },
    s.grace_ends_at && { icon: Hourglass, title: t('Grace period ends'), at: s.grace_ends_at, detail: t('15 minutes to move the car'), tone: 'warn' },
    s.departed_at && { icon: CarFront, title: t('Car left — charger freed'), at: s.departed_at, tone: 'ok' },
    payment && {
      icon: CircleDollarSign,
      title:
        payment.status === 'paid'
          ? t('Paid {amount}', { amount: money(payment.amount) })
          : t(PAYMENT_TITLE[payment.status] ?? 'Payment {status}', { status: payment.status }),
      at: payment.paid_at,
      detail: payment.method ? t(titleCase(payment.method)) : null,
      tone: payment.status === 'paid' ? 'ok' : 'warn',
    },
  ].filter(Boolean)

  const toneClass = { volt: 'bg-volt-soft text-volt-strong dark:text-volt', ok: 'bg-ok-soft text-ok', warn: 'bg-warn-soft text-warn', info: 'bg-info-soft text-info' }

  return (
    <motion.ol initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.08 } } }} className="relative space-y-5 p-5">
      <span className="absolute top-8 bottom-8 start-[37px] w-px bg-line" aria-hidden />
      {events.map((e, i) => (
        <motion.li key={i} variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0, transition: { duration: 0.45, ease } } }} className="relative flex gap-3.5">
          <span className={cn('relative grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-surface', toneClass[e.tone])}>
            {e.live && <span className="absolute inset-0 animate-ping rounded-full bg-volt/40" />}
            <e.icon className="relative size-4" />
          </span>
          <div className="min-w-0 pt-1">
            <div className="text-sm font-semibold text-fg">{e.title}</div>
            <div className="text-xs text-muted">
              {e.at && dateTime(e.at)}
              {e.at && e.detail && ' · '}
              {e.detail}
            </div>
          </div>
        </motion.li>
      ))}
    </motion.ol>
  )
}

function InfoCard({ title, icon: Icon, children }) {
  return (
    <Card className="p-5">
      <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold text-fg">
        <Icon className="size-4 text-muted" /> {title}
      </h3>
      <div className="mt-3 space-y-2 text-sm">{children}</div>
    </Card>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="text-end font-medium text-fg">{value || '—'}</span>
    </div>
  )
}
