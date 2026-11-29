import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  ArrowDownRight,
  ArrowUpRight,
  BatteryCharging,
  CalendarClock,
  DollarSign,
  LifeBuoy,
  MapPinned,
  PlugZap,
  Users,
  Zap,
} from 'lucide-react'
import { useAuth } from '../providers/AuthProvider'
import { useActiveSessions, useDashboard } from '../lib/queries'
import { Card, CardHeader } from '../components/ui/Card'
import { Skeleton } from '../components/ui/Skeleton'
import { Badge } from '../components/ui/Badge'
import { Odometer } from '../components/Odometer'
import { LoadWave } from '../components/LoadWave'
import { Photo, PhotoCredit } from '../components/Photo'
import { ErrorState, StaleBanner } from '../components/ErrorState'
import { IdleState, LiveSessionCard } from '../components/LiveSessionCard'
import { photos } from '../lib/photos'
import { cn } from '../lib/cn'
import { longDate, money, moneyCompact, number } from '../lib/format'
import { useT } from '../i18n'

const ease = [0.22, 1, 0.36, 1]
const container = { hidden: {}, show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } } }
const item = {
  hidden: { opacity: 0, y: 18, filter: 'blur(4px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, ease } },
}

const fmtMoney = (v) => money(v)
const fmtInt = (v) => Math.round(v).toLocaleString('en-US')
const fmtOne = (v) => number(v)

/** Drop today's (still-running) day so charts don't end in a false dip. */
const completeDays = (series = []) => series.slice(0, -1)
/** Total of the last 7 days including today. */
const lastWeek = (series = []) => series.slice(-7).reduce((s, p) => s + p.value, 0)
const sumAll = (series = []) => series.reduce((s, p) => s + p.value, 0)

/** Render a translated sentence whose {placeholders} are React nodes (e.g. a bold station name). */
function fill(text, nodes) {
  return text.split(/(\{\w+\})/).map((part, i) => {
    const key = part.match(/^\{(\w+)\}$/)?.[1]
    return key && key in nodes ? <Fragment key={i}>{nodes[key]}</Fragment> : part
  })
}

/** Last 7 complete days vs the 7 before → % change (null when there's no baseline). */
function weekDelta(series) {
  const days = completeDays(series)
  if (days.length < 14) return null
  const sum = (arr) => arr.reduce((s, p) => s + p.value, 0)
  const recent = sum(days.slice(-7))
  const before = sum(days.slice(-14, -7))
  if (before === 0) return recent === 0 ? 0 : null
  return ((recent - before) / before) * 100
}

export default function Overview() {
  const t = useT()
  const { user, can, station, refreshPermissions } = useAuth()
  const canReports = can('reports.view')
  const canSessions = can('sessions.view')
  const dashboard = useDashboard()
  const live = useActiveSessions()

  // A 403 means this role changed since sign-in → re-read permissions so sections hide themselves.
  useEffect(() => {
    if (dashboard.error?.response?.status === 403 || live.error?.response?.status === 403) refreshPermissions()
  }, [dashboard.error, live.error, refreshPermissions])

  const stats = dashboard.data?.stats
  const charts = dashboard.data?.charts
  const dashboardFailed = dashboard.isError && !dashboard.data

  return (
    <div className="space-y-6">
      <Greeting name={user?.full_name} station={station} />

      {(canSessions || canReports) && (
        <NetworkPulse live={live} charts={charts} canSessions={canSessions} canReports={canReports} scoped={!!station} />
      )}

      {canReports && dashboard.isRefetchError && (
        <StaleBanner updatedAt={dashboard.dataUpdatedAt} onRetry={() => dashboard.refetch()} />
      )}

      {canReports &&
        (dashboardFailed ? (
          <Card>
            <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} retrying={dashboard.isFetching} />
          </Card>
        ) : (
          <motion.div variants={container} initial="hidden" animate="show" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              id="revenue"
              label={t('Revenue collected')}
              icon={DollarSign}
              value={stats?.total_revenue}
              format={fmtMoney}
              series={charts?.revenue}
              footnote={t('Paid sessions')}
              loading={dashboard.isLoading}
              accent
            />
            <KpiCard
              id="energy"
              label={t('Energy delivered')}
              icon={Zap}
              value={stats?.total_energy_kwh}
              format={fmtOne}
              unit="kWh"
              series={charts?.energy}
              footnote={t('Completed sessions')}
              loading={dashboard.isLoading}
            />
            <KpiCard
              id="sessions"
              label={t('Sessions (30 days)')}
              icon={BatteryCharging}
              value={sumAll(charts?.sessions)}
              format={fmtInt}
              series={charts?.sessions}
              footnote={stats ? t('{count} charging now', { count: stats.current_sessions }) : ' '}
              loading={dashboard.isLoading}
            />
            <DriversCard stats={stats} loading={dashboard.isLoading} scoped={!!station} />
          </motion.div>
        ))}

      {canSessions && <LiveSessions live={live} />}

      {canReports && !dashboardFailed && (
        <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <TrendCard charts={charts} loading={dashboard.isLoading} />
          <PopularStations stations={charts?.popular_stations} loading={dashboard.isLoading} />
        </div>
      )}

      {canReports && !dashboardFailed && <NetworkStrip stats={stats} loading={dashboard.isLoading} />}

      {!canReports && !canSessions && (
        <Card className="p-8 text-center">
          <p className="font-display text-lg font-semibold text-fg">{t('Welcome to the control center')}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            {t('Your role doesn’t include the live overview. Use the menu to open the areas you work in.')}
          </p>
        </Card>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------- greeting */

function Greeting({ name, station }) {
  const t = useT()
  const hour = new Date().getHours()
  const first = name?.split(' ')[0] ?? ''
  const greeting =
    hour < 12
      ? t('Good morning, {name}', { name: first })
      : hour < 18
        ? t('Good afternoon, {name}', { name: first })
        : t('Good evening, {name}', { name: first })
  const date = longDate(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div>
      <div className="text-[11px] font-bold tracking-[0.16em] text-muted uppercase">{date}</div>
      <h1 className="mt-1 overflow-hidden font-display text-[28px] leading-tight font-semibold tracking-tight text-fg sm:text-[34px]">
        <motion.span className="block" initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ duration: 0.8, ease }}>
          {greeting}
        </motion.span>
      </h1>
      <p className="mt-1 text-sm text-muted">
        {station ? (
          fill(t('Here’s what’s happening at {station}.'), {
            station: <span className="font-semibold text-fg">{station.name}</span>,
          })
        ) : (
          t('Here’s what’s happening across the network.')
        )}
      </p>
    </div>
  )
}

/* ---------------------------------------------------------------- hero */

const fmtKw = (v) => Math.round(v).toLocaleString('en-US')

function NetworkPulse({ live, charts, canSessions, canReports, scoped }) {
  const t = useT()
  const photo = photos.stations
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 50, damping: 18 })
  const sy = useSpring(my, { stiffness: 50, damping: 18 })
  const px = useTransform(sx, (v) => v * -30)
  const py = useTransform(sy, (v) => v * -16)

  const kw = live.totalKw
  const level = Math.min(1, kw / 300)

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }

  return (
    <motion.section
      initial={{ opacity: 0, y: 20, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.8, ease }}
      onPointerMove={onMove}
      onPointerLeave={() => {
        mx.set(0)
        my.set(0)
      }}
      data-theme="dark"
      className="hero-surface hero-text relative isolate overflow-hidden rounded-3xl text-fg"
    >
      {/* Dark fade behind the text in both themes; the photo switches to its daylight twin in light mode. */}
      <motion.div className="absolute -inset-10 -z-10" style={{ x: px, y: py }}>
        <Photo photo={photo} position="70% 55%" eager />
      </motion.div>
      <div className="hero-scrim absolute inset-0 -z-10" />

      <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] text-fg/80 uppercase">
            <span className="relative flex size-2">
              {live.count > 0 && <span className="absolute inset-0 animate-ping rounded-full bg-volt opacity-70" />}
              <span className={cn('relative size-2 rounded-full', live.count > 0 ? 'bg-volt' : 'bg-fg/40')} />
            </span>
            {scoped ? t('Live station load') : t('Live network load')}
          </div>

          <div className="mt-3 flex items-end gap-3">
            {canSessions ? (
              <>
                <Odometer
                  value={kw}
                  format={fmtKw}
                  className="font-display text-[64px] font-semibold tracking-tighter text-fg sm:text-[88px]"
                />
                <span className="mb-2 font-display text-2xl font-semibold text-fg/70 sm:mb-3">kW</span>
              </>
            ) : (
              <span className="font-display text-4xl font-semibold text-fg">{t('Network overview')}</span>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            {canSessions && (
              <HeroStat icon={BatteryCharging} label={t('charging now')}>
                <Odometer value={live.count} />
              </HeroStat>
            )}
            {canReports && charts && (
              <>
                <HeroStat icon={Zap} label={t('kWh this week')}>
                  <Odometer value={lastWeek(charts.energy)} format={fmtOne} />
                </HeroStat>
                <HeroStat icon={DollarSign} label={t('revenue this week')}>
                  <Odometer value={lastWeek(charts.revenue)} format={fmtMoney} />
                </HeroStat>
              </>
            )}
          </div>
        </div>
        <PhotoCredit photo={photo} className="hidden text-fg/80 lg:block" />
      </div>

      <div className="h-24 sm:h-28">
        <LoadWave level={canSessions ? level : 0.35} />
      </div>
    </motion.section>
  )
}

function HeroStat({ icon: Icon, label, children }) {
  return (
    <motion.div whileHover={{ y: -2 }} className="hero-chip flex items-center gap-2.5 rounded-xl px-3.5 py-2 backdrop-blur-md">
      <Icon className="size-4 text-volt" />
      <span className="font-display text-lg leading-none font-semibold text-fg">{children}</span>
      <span className="text-xs font-medium text-fg/70">{label}</span>
    </motion.div>
  )
}

/* ---------------------------------------------------------------- KPI cards */

function Delta({ value }) {
  const t = useT()
  if (value === null || value === undefined) return <span className="text-xs text-muted">{t('No earlier data')}</span>
  const up = value >= 0
  const Arrow = up ? ArrowUpRight : ArrowDownRight
  return (
    <span
      className={cn('inline-flex items-center gap-0.5 text-xs font-bold whitespace-nowrap', up ? 'text-ok' : 'text-bad')}
      title={t('Last 7 complete days compared with the 7 days before')}
    >
      <Arrow className="size-3.5" />
      {Math.abs(value).toFixed(0)}%<span className="ms-1 font-medium text-muted">{t('7-day')}</span>
    </span>
  )
}

function KpiCard({ id, label, icon: Icon, value, format, unit, series, footnote, loading, accent }) {
  const delta = useMemo(() => weekDelta(series), [series])
  return (
    <motion.div variants={item} className="h-full">
      <Card interactive className={cn('relative h-full overflow-hidden p-5', accent && 'border-volt/40')}>
        {accent && <div className="pointer-events-none absolute -top-20 -end-16 size-52 rounded-full bg-volt/15 blur-3xl" />}
        <div className="relative flex items-center justify-between">
          <span className="text-[13px] font-semibold text-muted">{label}</span>
          <motion.span
            whileHover={{ rotate: -12, scale: 1.1 }}
            className={cn('grid size-9 place-items-center rounded-xl', accent ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted')}
          >
            <Icon className="size-[18px]" />
          </motion.span>
        </div>
        <div className="relative mt-4 flex items-baseline gap-1.5">
          {loading ? (
            <Skeleton className="h-9 w-32" />
          ) : (
            <>
              <Odometer value={value} format={format} className="font-display text-[32px] font-semibold tracking-tight text-fg" />
              {unit && <span className="text-sm font-semibold text-muted">{unit}</span>}
            </>
          )}
        </div>
        <div className="relative mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0 space-y-1">
            {series && !loading && <Delta value={delta} />}
            <div className="truncate text-xs text-muted">{footnote}</div>
          </div>
          {series && !loading && <Sparkline data={completeDays(series)} id={id} />}
        </div>
      </Card>
    </motion.div>
  )
}

function DriversCard({ stats, loading, scoped }) {
  const t = useT()
  const total = stats?.total_users ?? 0
  const active = stats?.active_users ?? 0
  const share = total ? (active / total) * 100 : 0
  return (
    <motion.div variants={item} className="h-full">
      <Card interactive className="h-full p-5">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-semibold text-muted">{scoped ? t('Drivers at this station') : t('EV drivers')}</span>
          <motion.span whileHover={{ rotate: -12, scale: 1.1 }} className="grid size-9 place-items-center rounded-xl bg-surface-2 text-muted">
            <Users className="size-[18px]" />
          </motion.span>
        </div>
        <div className="mt-4">
          {loading ? (
            <Skeleton className="h-9 w-20" />
          ) : (
            <Odometer value={total} format={fmtInt} className="font-display text-[32px] font-semibold tracking-tight text-fg" />
          )}
        </div>
        <div className="mt-4 space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="font-semibold text-fg">{t('{count} active', { count: active })}</span>
            <span className="text-muted">{Math.round(share)}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-surge to-volt"
              initial={{ width: 0 }}
              animate={{ width: `${share}%` }}
              transition={{ duration: 1.1, ease, delay: 0.3 }}
            />
          </div>
        </div>
      </Card>
    </motion.div>
  )
}

function Sparkline({ data, id }) {
  const points = data.slice(-14)
  if (points.length < 2) return null
  const max = Math.max(...points.map((p) => p.value), 1)
  const w = 96
  const h = 34
  const step = w / (points.length - 1)
  const coords = points.map((p, i) => [i * step, h - 3 - (p.value / max) * (h - 6)])
  const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const area = `${line} L${w},${h} L0,${h} Z`
  const [lx, ly] = coords.at(-1)
  const gid = `spark-${id.replace(/\W/g, '')}`

  return (
    <svg width={w} height={h} className="shrink-0 overflow-visible" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--volt)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--volt)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path d={area} fill={`url(#${gid})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9, duration: 0.6 }} />
      <motion.path
        d={line}
        fill="none"
        stroke="var(--volt)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.3, ease, delay: 0.3 }}
      />
      <motion.circle cx={lx} cy={ly} r={3} fill="var(--volt)" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.5 }} />
      <motion.circle
        cx={lx}
        cy={ly}
        r={3}
        fill="none"
        stroke="var(--volt)"
        style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
        initial={{ scale: 1, opacity: 0 }}
        animate={{ scale: [1, 3], opacity: [0.8, 0] }}
        transition={{ duration: 1.8, repeat: Infinity, delay: 1.6 }}
      />
    </svg>
  )
}

/* ---------------------------------------------------------------- live sessions */

function LiveSessions({ live }) {
  const t = useT()
  const failed = live.isError && !live.data
  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2.5">
            {t('Live charging')}
            {live.count > 0 && (
              <Badge tone="volt" dot pulse>
                {t('{count} active', { count: live.count })}
              </Badge>
            )}
          </span>
        }
        subtitle={t('Readings update on their own as the simulator ticks')}
        action={
          <Link to="/sessions" className="group inline-flex items-center gap-1 rounded-lg text-[13px] font-semibold text-muted hover:text-fg">
            {t('All sessions')}{' '}
            <ArrowUpRight className="rtl:-scale-x-100 size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 rtl:group-hover:-translate-x-0.5" />
          </Link>
        }
      />
      <div className="p-5">
        {live.isRefetchError && (
          <div className="mb-4">
            <StaleBanner updatedAt={live.dataUpdatedAt} onRetry={() => live.refetch()} />
          </div>
        )}
        {live.isLoading ? (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-[168px] rounded-2xl" />
            ))}
          </div>
        ) : failed ? (
          <ErrorState error={live.error} onRetry={() => live.refetch()} retrying={live.isFetching} className="py-6" />
        ) : live.list.length === 0 ? (
          <IdleState />
        ) : (
          <motion.div layout variants={container} initial="hidden" animate="show" className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
            {live.list.map((s) => (
              <LiveSessionCard key={s.id} session={s} stale={live.isRefetchError} />
            ))}
          </motion.div>
        )}
      </div>
    </Card>
  )
}

/* ---------------------------------------------------------------- trend chart */

const metrics = [
  { key: 'revenue', label: 'Revenue', format: (v) => money(v), axis: (v) => moneyCompact(v) },
  {
    key: 'sessions',
    label: 'Sessions',
    format: (v, t) => (v === 1 ? t('1 session') : t('{count} sessions', { count: v })),
    axis: (v) => v,
  },
  { key: 'energy', label: 'Energy', format: (v) => `${number(v)} kWh`, axis: (v) => number(v) },
]

function TrendCard({ charts, loading }) {
  const t = useT()
  const [metric, setMetric] = useState(metrics[0])
  const data = useMemo(
    () =>
      completeDays(charts?.[metric.key]).map((p) => ({
        ...p,
        label: longDate(p.date, { day: 'numeric', month: 'short' }),
      })),
    // t changes with the UI language → re-label the dates
    [charts, metric, t],
  )
  const total = data.reduce((sum, p) => sum + p.value, 0)

  return (
    <Card className="flex flex-col">
      <CardHeader
        title={t('Last 30 days')}
        subtitle={loading ? ' ' : t('{total} · complete days', { total: metric.format(Math.round(total * 100) / 100, t) })}
        action={
          <div role="tablist" aria-label={t('Chart metric')} className="flex rounded-xl border border-line bg-surface-2 p-1">
            {metrics.map((m) => (
              <button
                key={m.key}
                role="tab"
                aria-selected={metric.key === m.key}
                onClick={() => setMetric(m)}
                className={cn(
                  'relative rounded-lg px-3 py-1 text-xs font-semibold transition-colors',
                  metric.key === m.key ? 'text-fg' : 'text-muted hover:text-fg',
                )}
              >
                {metric.key === m.key && (
                  <motion.span
                    layoutId="trend-tab"
                    className="absolute inset-0 rounded-lg bg-surface shadow-card ring-1 ring-line"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                )}
                <span className="relative">{t(m.label)}</span>
              </button>
            ))}
          </div>
        }
      />
      <div className="h-[300px] px-2 pt-4 pb-3">
        {loading ? (
          <Skeleton className="mx-3 h-full" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--volt)" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="var(--volt)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="trendStroke" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--surge)" />
                  <stop offset="100%" stopColor="var(--volt)" />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--line)" strokeDasharray="3 6" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis
                tick={{ fill: 'var(--muted)', fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={56}
                tickFormatter={metric.axis}
                allowDecimals={metric.key !== 'sessions'}
              />
              <Tooltip
                cursor={{ stroke: 'var(--volt)', strokeOpacity: 0.4, strokeDasharray: '4 4' }}
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div className="rounded-xl border border-line bg-surface/95 px-3 py-2 shadow-card backdrop-blur">
                      <div className="text-[11px] text-muted">{label}</div>
                      <div className="text-sm font-semibold text-fg">{metric.format(payload[0].value, t)}</div>
                    </div>
                  ) : null
                }
              />
              <Area
                key={metric.key}
                type="monotone"
                dataKey="value"
                stroke="url(#trendStroke)"
                strokeWidth={2.5}
                fill="url(#trendFill)"
                animationDuration={1100}
                animationEasing="ease-out"
                activeDot={{ r: 5, fill: 'var(--volt)', stroke: 'var(--surface)', strokeWidth: 3 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  )
}

/* ---------------------------------------------------------------- popular stations */

function PopularStations({ stations = [], loading }) {
  const t = useT()
  const { can } = useAuth()
  const max = Math.max(...stations.map((s) => s.sessions_count), 1)
  const canOpen = can('stations.view')

  return (
    <Card>
      <CardHeader title={t('Busiest stations')} subtitle={t('By sessions, last 30 days')} />
      <div className="space-y-1 p-3">
        {loading ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="mx-2 my-2 h-12" />)
        ) : stations.length === 0 ? (
          <p className="px-3 py-10 text-center text-sm text-muted">{t('Rankings appear once drivers start charging.')}</p>
        ) : (
          stations.map((s, i) => {
            const Row = canOpen ? Link : 'div'
            return (
              <motion.div
                key={s.id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.07, duration: 0.5, ease }}
              >
                <Row
                  {...(canOpen ? { to: `/stations/${s.id}` } : {})}
                  className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-2"
                >
                  <span
                    className={cn(
                      'grid size-8 shrink-0 place-items-center rounded-lg font-display text-sm font-bold transition-transform group-hover:scale-110',
                      i === 0 ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-muted',
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-fg">{s.name}</span>
                      <span className="shrink-0 text-xs font-semibold text-muted tabular">
                        {s.sessions_count === 1 ? t('1 session') : t('{count} sessions', { count: s.sessions_count })}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-surge to-volt"
                        initial={{ width: 0 }}
                        animate={{ width: `${(s.sessions_count / max) * 100}%` }}
                        transition={{ duration: 1, ease, delay: 0.25 + i * 0.08 }}
                      />
                    </div>
                    <div className="mt-1 flex gap-3 text-[11px] font-medium text-muted">
                      <span>{number(s.energy_kwh ?? 0)} kWh</span>
                      <span>{money(s.revenue ?? 0)}</span>
                      {s.reviews_avg_rating && <span>★ {Number(s.reviews_avg_rating).toFixed(1)}</span>}
                    </div>
                  </div>
                </Row>
              </motion.div>
            )
          })
        )}
      </div>
    </Card>
  )
}

/* ---------------------------------------------------------------- network strip */

function NetworkStrip({ stats, loading }) {
  const t = useT()
  const { can } = useAuth()
  const tiles = [
    { label: t('Stations'), value: stats?.total_stations, icon: MapPinned, to: '/stations', perm: 'stations.view' },
    { label: t('Chargers in service'), value: stats?.active_chargers, icon: PlugZap, to: '/chargers', perm: 'chargers.view' },
    { label: t('Upcoming reservations'), value: stats?.upcoming_reservations, icon: CalendarClock, to: '/reservations', perm: 'reservations.view' },
    { label: t('Open tickets'), value: stats?.open_tickets, icon: LifeBuoy, to: '/tickets', perm: 'tickets.view', warn: stats?.open_tickets > 0 },
  ]

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-4">
      {tiles.map(({ label, value, icon: Icon, to, perm, warn }) => {
        const Tile = can(perm) ? Link : 'div'
        return (
          <motion.div key={to} variants={item}>
            <Tile
              {...(can(perm) ? { to } : {})}
              className="spotlight group flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-line-strong"
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
                e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
              }}
            >
              <span
                className={cn(
                  'grid size-10 shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6',
                  warn ? 'bg-warn-soft text-warn' : 'bg-surface-2 text-muted',
                )}
              >
                <Icon className="size-[18px]" />
              </span>
              <div className="min-w-0">
                {loading ? (
                  <Skeleton className="h-6 w-10" />
                ) : (
                  <Odometer value={value} format={fmtInt} className="font-display text-xl font-semibold text-fg" />
                )}
                <div className="text-xs leading-snug text-muted">{label}</div>
              </div>
              {Tile === Link && (
                <ArrowUpRight className="rtl:-scale-x-100 ms-auto size-4 shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
              )}
            </Tile>
          </motion.div>
        )
      })}
    </motion.div>
  )
}
