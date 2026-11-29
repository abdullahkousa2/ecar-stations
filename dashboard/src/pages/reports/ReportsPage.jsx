import { useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BatteryCharging, CalendarClock, CreditCard, DollarSign, Download, MapPinned, Printer, Users, Zap } from 'lucide-react'
import { PageHero } from '../../components/PageHero'
import { Card, CardHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Select, Segmented } from '../../components/ui/Field'
import { Skeleton } from '../../components/ui/Skeleton'
import { ErrorState } from '../../components/ErrorState'
import { Odometer } from '../../components/Odometer'
import { useStationOptions } from '../chargers/queries'
import { api, unwrap } from '../../lib/api'
import { photos } from '../../lib/photos'
import { longDate, money, moneyCompact, number, titleCase } from '../../lib/format'
import { PAYMENT_TYPE } from '../../lib/payments'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
const PALETTE = ['var(--volt)', 'var(--surge)', 'var(--warn)', 'var(--info)', 'var(--bad)', 'var(--ok)', 'var(--faint)']

const TABS = [
  { key: 'revenue', label: 'Revenue', report: 'Revenue report', icon: DollarSign, station: true },
  { key: 'energy', label: 'Energy', report: 'Energy report', icon: Zap, station: true },
  { key: 'sessions', label: 'Sessions', report: 'Sessions report', icon: BatteryCharging, station: true },
  { key: 'reservations', label: 'Reservations', report: 'Reservations report', icon: CalendarClock, station: true },
  { key: 'users', label: 'Drivers', report: 'Drivers report', icon: Users, station: false },
  { key: 'payments', label: 'Payments', report: 'Payments report', icon: CreditCard, station: false },
  { key: 'stations', label: 'Stations', report: 'Stations report', icon: MapPinned, station: false },
]

const iso = (d) => {
  const x = new Date(d)
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset())
  return x.toISOString().slice(0, 10)
}
const daysAgo = (n) => iso(Date.now() - n * 86_400_000)
const PRESETS = [
  { key: '7', label: '7 days', from: () => daysAgo(6) },
  { key: '30', label: '30 days', from: () => daysAgo(29) },
  { key: '90', label: '90 days', from: () => daysAgo(89) },
  { key: 'month', label: 'This month', from: () => iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)) },
]

/** Download rows as a CSV file (Excel opens it directly). */
function downloadCsv(filename, rows) {
  if (!rows?.length) return
  const cols = Object.keys(rows[0])
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n')
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}

export default function ReportsPage() {
  const t = useT()
  const { station: myStation } = useAuth()
  const stations = useStationOptions()
  const [tab, setTab] = useState('revenue')
  const [preset, setPreset] = useState('30')
  const [range, setRange] = useState({ from: daysAgo(29), to: iso(Date.now()) })
  const [stationId, setStationId] = useState('')
  const meta = TABS.find((x) => x.key === tab)

  const choosePreset = (key) => {
    setPreset(key)
    const p = PRESETS.find((x) => x.key === key)
    if (p) setRange({ from: p.from(), to: iso(Date.now()) })
  }

  const params = { from: range.from, to: range.to, ...(meta.station && stationId ? { station_id: stationId } : {}) }
  const report = useQuery({
    queryKey: ['reports', tab, params],
    queryFn: () => unwrap(api.get(`/admin/reports/${tab}`, { params })),
    placeholderData: keepPreviousData,
  })
  const data = report.data

  const exportRows = () => {
    if (!data) return
    const name = `ecar-${tab}-${range.from}_to_${range.to}.csv`
    if (tab === 'stations') {
      downloadCsv(
        name,
        data.stations.map((s) => ({ station: s.name, chargers: s.chargers_count, sessions: s.sessions_count, energy_kwh: Number(s.energy_kwh ?? 0), revenue_usd: Number(s.revenue ?? 0), rating: s.reviews_avg_rating ? Number(s.reviews_avg_rating).toFixed(2) : '' })),
      )
    } else if (tab === 'payments') {
      downloadCsv(name, data.breakdown.map((b) => ({ type: b.type, method: b.method ?? 'none', status: b.status, count: b.count, total_usd: Number(b.total ?? 0) })))
    } else {
      downloadCsv(name, data.daily.map((d) => ({ date: d.date, [tab === 'revenue' ? 'revenue_usd' : tab === 'energy' ? 'energy_kwh' : 'count']: d.value })))
    }
  }

  return (
    <div className="space-y-6 print:space-y-4">
      <div className="print:hidden">
        <PageHero
          photo={photos.stations}
          position="60% 50%"
          compact
          eyebrow={t('Insights')}
          title={t('Reports')}
          description={t('Pick a period and a report. Everything can be exported to CSV for Excel or printed as a PDF.')}
          actions={
            <div className="flex gap-2">
              <Button variant="secondary" onClick={exportRows} disabled={!data}>
                <Download className="size-4" /> {t('Export CSV')}
              </Button>
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="size-4" /> {t('Print')}
              </Button>
            </div>
          }
        />
      </div>

      <div className="hidden print:block">
        <h1 className="font-display text-2xl font-semibold">{t('ECar Stations — {report}', { report: t(meta.report) })}</h1>
        <p className="text-sm">
          {t('{from} to {to}', { from: range.from, to: range.to })}
          {stationId && meta.station ? ` · ${stations.data?.find((s) => String(s.id) === stationId)?.name}` : ''}
        </p>
      </div>

      {/* controls */}
      <div className="space-y-3 print:hidden">
        <div className="flex gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1.5 shadow-card">
          {TABS.map((tb) => (
            <button
              key={tb.key}
              onClick={() => setTab(tb.key)}
              className={cn('relative flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors', tab === tb.key ? 'text-fg' : 'text-muted hover:text-fg')}
            >
              {tab === tb.key && <motion.span layoutId="report-tab" className="absolute inset-0 rounded-xl bg-surface-2 ring-1 ring-line" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <tb.icon className={cn('relative size-4', tab === tb.key && 'text-volt-strong dark:text-volt')} />
              <span className="relative">{t(tb.label)}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Segmented
            value={preset}
            onChange={choosePreset}
            size="sm"
            layoutId="report-preset"
            className="lg:w-[420px]"
            options={[...PRESETS.map((p) => ({ value: p.key, label: t(p.label) })), { value: 'custom', label: t('Custom') }]}
          />
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={range.from}
              max={range.to}
              onChange={(e) => {
                setPreset('custom')
                setRange((r) => ({ ...r, from: e.target.value }))
              }}
              className="h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-fg outline-none focus:border-volt"
              aria-label={t('From')}
            />
            <span className="text-muted">–</span>
            <input
              type="date"
              value={range.to}
              min={range.from}
              onChange={(e) => {
                setPreset('custom')
                setRange((r) => ({ ...r, to: e.target.value }))
              }}
              className="h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-fg outline-none focus:border-volt"
              aria-label={t('To')}
            />
          </div>
          {meta.station && !myStation && (
            <Select value={stationId} onChange={(e) => setStationId(e.target.value)} className="lg:ms-auto lg:w-60" aria-label={t('Station')}>
              <option value="">{t('All stations')}</option>
              {stations.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
        </div>
      </div>

      {report.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="h-[340px] rounded-2xl" />
        </div>
      ) : report.isError && !data ? (
        <Card>
          <ErrorState error={report.error} onRetry={() => report.refetch()} />
        </Card>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.35, ease }}
            className={cn('space-y-4 transition-opacity', report.isPlaceholderData && 'opacity-60')}
          >
            <ReportBody tab={tab} data={data} />
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  )
}

/* ---------------------------------------------------------------- per report */

function ReportBody({ tab, data }) {
  const t = useT()
  if (!data) return null
  const kwh = (v) => `${number(v)} kWh`
  switch (tab) {
    case 'revenue':
      return (
        <>
          <Kpis
            items={[
              { label: t('Revenue'), value: data.summary.total, format: money },
              ...Object.entries(data.summary.by_method ?? {}).map(([m, v]) => ({ label: t('via {method}', { method: t(titleCase(m)) }), value: Number(v), format: money })),
            ]}
          />
          <TrendAndDonut daily={data.daily} format={money} axis={moneyCompact} title={t('Revenue per day')} breakdown={data.summary.by_method} breakdownTitle={t('By payment method')} breakdownFormat={money} />
        </>
      )
    case 'energy':
      return (
        <>
          <Kpis
            items={[
              { label: t('Energy delivered'), value: data.summary.total_kwh, format: kwh },
              ...Object.entries(data.summary.by_current ?? {}).map(([c, v]) => ({ label: t('{current} charging', { current: c }), value: Number(v), format: kwh })),
            ]}
          />
          <TrendAndDonut daily={data.daily} format={kwh} axis={number} title={t('Energy per day')} breakdown={data.summary.by_current} breakdownTitle={t('AC vs DC')} breakdownFormat={kwh} />
        </>
      )
    case 'sessions':
      return (
        <>
          <Kpis
            items={[
              { label: t('Sessions'), value: data.summary.total, format: (v) => number(Math.round(v)) },
              { label: t('Average duration'), value: data.summary.avg_duration_minutes, format: (v) => t('{value} min', { value: number(v) }) },
              { label: t('Average energy'), value: data.summary.avg_energy_kwh, format: kwh },
            ]}
          />
          <TrendAndDonut
            daily={data.daily}
            bars
            format={(v) => (Number(v) === 1 ? t('1 session') : t('{count} sessions', { count: v }))}
            axis={(v) => v}
            title={t('Sessions per day')}
            breakdown={data.summary.by_status}
            breakdownTitle={t('By status')}
            breakdownFormat={(v) => `${v}`}
          />
        </>
      )
    case 'reservations':
      return (
        <>
          <Kpis
            items={[
              { label: t('Reservations'), value: data.summary.total, format: (v) => number(Math.round(v)) },
              { label: t('No-show rate'), value: data.summary.no_show_rate_percent, format: (v) => `${number(v)}%`, tone: data.summary.no_show_rate_percent > 20 ? 'bad' : undefined },
              { label: t('Completed'), value: Number(data.summary.by_status?.completed ?? 0), format: (v) => number(Math.round(v)) },
            ]}
          />
          <TrendAndDonut
            daily={data.daily}
            bars
            format={(v) => (Number(v) === 1 ? t('1 booking') : t('{count} bookings', { count: v }))}
            axis={(v) => v}
            title={t('Bookings per day')}
            breakdown={renameExpired(data.summary.by_status)}
            breakdownTitle={t('By outcome')}
            breakdownFormat={(v) => `${v}`}
          />
        </>
      )
    case 'users':
      return (
        <>
          <Kpis
            items={[
              { label: t('Drivers'), value: data.summary.total, format: (v) => number(Math.round(v)) },
              { label: t('New in period'), value: data.summary.new_in_period, format: (v) => number(Math.round(v)) },
              { label: t('Active'), value: Number(data.summary.by_status?.active ?? 0), format: (v) => number(Math.round(v)) },
            ]}
          />
          <TrendAndDonut
            daily={data.daily}
            bars
            format={(v) => (Number(v) === 1 ? t('1 sign-up') : t('{count} sign-ups', { count: v }))}
            axis={(v) => v}
            title={t('New drivers per day')}
            breakdown={data.summary.by_status}
            breakdownTitle={t('By status')}
            breakdownFormat={(v) => `${v}`}
          />
        </>
      )
    case 'payments':
      return <PaymentsBreakdown data={data} />
    case 'stations':
      return <StationsTable stations={data.stations} />
    default:
      return null
  }
}

const renameExpired = (byStatus = {}) => Object.fromEntries(Object.entries(byStatus).map(([k, v]) => [k === 'expired' ? 'no-show' : k, v]))

function Kpis({ items }) {
  return (
    <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.06 } } }} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {items.map((k) => (
        <motion.div key={k.label} variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease } } }}>
          <Card interactive className="p-5 print:shadow-none">
            <div className="text-[13px] font-semibold text-muted">{k.label}</div>
            <Odometer value={Number(k.value ?? 0)} format={k.format} className={cn('mt-3 font-display text-[30px] font-semibold tracking-tight', k.tone === 'bad' ? 'text-bad' : 'text-fg')} />
          </Card>
        </motion.div>
      ))}
    </motion.div>
  )
}

function ChartTooltip({ active, payload, label, format }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-line bg-surface/95 px-3 py-2 shadow-card backdrop-blur">
      <div className="text-[11px] text-muted">{label}</div>
      <div className="text-sm font-semibold text-fg">{format(payload[0].value)}</div>
    </div>
  )
}

function TrendAndDonut({ daily = [], format, axis, title, bars = false, breakdown, breakdownTitle, breakdownFormat }) {
  const t = useT()
  const series = daily.map((p) => ({ ...p, label: longDate(p.date, { day: 'numeric', month: 'short' }) }))
  const total = series.reduce((s, p) => s + p.value, 0)
  const slices = Object.entries(breakdown ?? {})
    .map(([name, value]) => ({ name: titleCase(name), value: Number(value) }))
    .filter((s) => s.value > 0)

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <Card className="print:break-inside-avoid print:shadow-none">
        <CardHeader title={title} subtitle={t('{total} in this period', { total: format(Math.round(total * 100) / 100) })} />
        <div className="h-[320px] px-2 pt-4 pb-3">
          <ResponsiveContainer width="100%" height="100%">
            {bars ? (
              <BarChart data={series} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="barFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--volt)" />
                    <stop offset="100%" stopColor="var(--surge)" stopOpacity={0.7} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--line)" strokeDasharray="3 6" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} width={40} allowDecimals={false} tickFormatter={axis} />
                <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={(p) => <ChartTooltip {...p} format={format} />} />
                <Bar dataKey="value" fill="url(#barFill)" radius={[6, 6, 0, 0]} animationDuration={900} />
              </BarChart>
            ) : (
              <AreaChart data={series} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="repFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--volt)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--volt)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="repStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="var(--surge)" />
                    <stop offset="100%" stopColor="var(--volt)" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--line)" strokeDasharray="3 6" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} width={56} tickFormatter={axis} />
                <Tooltip cursor={{ stroke: 'var(--volt)', strokeOpacity: 0.4, strokeDasharray: '4 4' }} content={(p) => <ChartTooltip {...p} format={format} />} />
                <Area type="monotone" dataKey="value" stroke="url(#repStroke)" strokeWidth={2.5} fill="url(#repFill)" animationDuration={1000} activeDot={{ r: 5, fill: 'var(--volt)', stroke: 'var(--surface)', strokeWidth: 3 }} />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </Card>
      <Donut title={breakdownTitle} slices={slices} format={breakdownFormat} />
    </div>
  )
}

function Donut({ title, slices, format }) {
  const t = useT()
  const [active, setActive] = useState(null)
  const total = slices.reduce((s, x) => s + x.value, 0)
  const shown = active !== null ? slices[active] : null
  return (
    <Card className="print:break-inside-avoid print:shadow-none">
      <CardHeader title={title} subtitle={slices.length ? t('Hover a slice') : t('No data in this period')} />
      {slices.length > 0 && (
        <div className="p-5">
          <div className="relative mx-auto h-52 w-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="68%"
                  outerRadius="96%"
                  paddingAngle={2}
                  stroke="none"
                  onMouseEnter={(_, i) => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  animationDuration={900}
                >
                  {slices.map((s, i) => (
                    <Cell key={s.name} fill={PALETTE[i % PALETTE.length]} opacity={active === null || active === i ? 1 : 0.35} style={{ transition: 'opacity .2s' }} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
              <AnimatePresence mode="wait">
                <motion.div key={shown?.name ?? 'total'} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.15 }}>
                  <div className="font-display text-xl font-semibold text-fg">{format(shown ? shown.value : Math.round(total * 100) / 100)}</div>
                  <div className="text-xs text-muted">{shown ? `${t(shown.name)} · ${Math.round((shown.value / total) * 100)}%` : t('Total')}</div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <ul className="mt-5 space-y-2">
            {slices.map((s, i) => (
              <li key={s.name} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} className="flex items-center justify-between gap-3 rounded-lg px-2 py-1 text-sm hover:bg-surface-2">
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
                  <span className="text-fg">{t(s.name)}</span>
                </span>
                <span className="font-semibold text-fg tabular">{format(s.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

function PaymentsBreakdown({ data }) {
  const t = useT()
  const rows = data.breakdown ?? []
  const paid = rows.filter((r) => r.status === 'paid').reduce((s, r) => s + Number(r.total ?? 0), 0)
  const pending = rows.filter((r) => r.status === 'pending').reduce((s, r) => s + Number(r.total ?? 0), 0)
  const refunded = rows.filter((r) => r.status === 'refunded').reduce((s, r) => s + Number(r.total ?? 0), 0)
  const byMethod = rows
    .filter((r) => r.status === 'paid')
    .reduce((acc, r) => ({ ...acc, [r.method ?? 'none']: (acc[r.method ?? 'none'] ?? 0) + Number(r.total ?? 0) }), {})
  const slices = Object.entries(byMethod).map(([name, value]) => ({ name: titleCase(name), value }))
  return (
    <>
      <Kpis
        items={[
          { label: t('Paid'), value: paid, format: money },
          { label: t('Awaiting payment'), value: pending, format: money },
          { label: t('Refunded'), value: refunded, format: money },
          { label: t('Wallet top-ups'), value: data.wallet_deposits_total, format: money },
        ]}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Card spotlight={false} className="overflow-hidden print:shadow-none">
          <CardHeader title={t('Breakdown')} subtitle={t('Every payment in the period, grouped')} />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-start text-[11px] font-bold tracking-[0.12em] text-muted uppercase">
                  <th className="px-5 py-3">{t('Type')}</th>
                  <th className="px-4 py-3">{t('Method')}</th>
                  <th className="px-4 py-3">{t('Status')}</th>
                  <th className="px-4 py-3 text-end">{t('Count')}</th>
                  <th className="px-5 py-3 text-end">{t('Total')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <motion.tr key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }} className="border-b border-line/60 last:border-0">
                    <td className="px-5 py-2.5 text-fg">{t(PAYMENT_TYPE[r.type] ?? titleCase(r.type))}</td>
                    <td className="px-4 py-2.5 text-fg">{r.method ? t(titleCase(r.method)) : '—'}</td>
                    <td className="px-4 py-2.5 text-muted">{t(titleCase(r.status))}</td>
                    <td className="px-4 py-2.5 text-end text-fg tabular">{r.count}</td>
                    <td className="px-5 py-2.5 text-end font-semibold text-fg tabular">{money(r.total)}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Donut title={t('Paid, by method')} slices={slices} format={money} />
      </div>
    </>
  )
}

function StationsTable({ stations = [] }) {
  const t = useT()
  const sorted = useMemo(() => [...stations].sort((a, b) => b.sessions_count - a.sessions_count), [stations])
  const max = Math.max(...sorted.map((s) => s.sessions_count), 1)
  return (
    <Card spotlight={false} className="overflow-hidden print:shadow-none">
      <CardHeader title={t('Stations compared')} subtitle={t('Sessions, energy, revenue and rating in the period')} />
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-line text-start text-[11px] font-bold tracking-[0.12em] text-muted uppercase">
              <th className="px-5 py-3">{t('Station')}</th>
              <th className="px-4 py-3">{t('Sessions')}</th>
              <th className="px-4 py-3 text-end">{t('Energy')}</th>
              <th className="px-4 py-3 text-end">{t('Revenue')}</th>
              <th className="px-4 py-3 text-end">{t('Chargers')}</th>
              <th className="px-5 py-3 text-end">{t('Rating')}</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((s, i) => (
              <tr key={s.id} className="border-b border-line/60 last:border-0">
                <td className="px-5 py-3 font-semibold text-fg">{s.name}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="h-2 w-40 overflow-hidden rounded-full bg-surface-3">
                      <motion.div className="h-full rounded-full bg-gradient-to-r rtl:bg-gradient-to-l from-surge to-volt" initial={{ width: 0 }} animate={{ width: `${(s.sessions_count / max) * 100}%` }} transition={{ duration: 0.9, ease, delay: i * 0.08 }} />
                    </div>
                    <span className="text-fg tabular">{s.sessions_count}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-end text-fg tabular">{number(s.energy_kwh ?? 0)} kWh</td>
                <td className="px-4 py-3 text-end font-semibold text-fg tabular">{money(s.revenue ?? 0)}</td>
                <td className="px-4 py-3 text-end text-muted tabular">{s.chargers_count}</td>
                <td className="px-5 py-3 text-end text-fg tabular">{s.reviews_avg_rating ? `★ ${Number(s.reviews_avg_rating).toFixed(1)}` : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}
