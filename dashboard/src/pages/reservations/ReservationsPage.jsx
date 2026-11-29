import { useEffect, useMemo, useRef, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { CalendarCheck, CalendarClock, CalendarX2, ChevronLeft, ChevronRight, LayoutList, Rows3 } from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { Select, Segmented } from '../../components/ui/Field'
import { DataTable } from '../../components/ui/DataTable'
import { Pagination } from '../../components/ui/Pagination'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { ReservationSheet } from './ReservationSheet'
import { ReservationStatus } from './ReservationStatus'
import { useAllChargers, useStationOptions } from '../chargers/queries'
import { api, unwrap } from '../../lib/api'
import { useNow } from '../../lib/hooks'
import { photos } from '../../lib/photos'
import { dateTime, longDate, time } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
const STATUSES = ['', 'pending', 'confirmed', 'completed', 'expired', 'cancelled']
const STATUS_LABEL = { '': 'All', pending: 'Pending', confirmed: 'Confirmed', completed: 'Completed', expired: 'No-show', cancelled: 'Cancelled' }

const toISODate = (d) => {
  const x = new Date(d)
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset())
  return x.toISOString().slice(0, 10)
}

/** Total for a status, from page 1's paginator (cheap summary for the hero). */
const useStatusCount = (status) =>
  useQuery({
    queryKey: ['reservations', 'count', status],
    queryFn: () => unwrap(api.get('/admin/reservations', { params: { status } })).then((d) => d.reservations.total),
  })

export default function ReservationsPage() {
  const t = useT()
  const [view, setView] = useState('schedule')
  const [openId, setOpenId] = useState(null)
  const confirmed = useStatusCount('confirmed')
  const completed = useStatusCount('completed')
  const expired = useStatusCount('expired')

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.reservations}
        position="68% 90%"
        eyebrow={t('Operations')}
        title={t('Reservations')}
        description={t('Booked charging slots. A driver who hasn’t arrived 15 minutes after the start becomes a no-show and the charger is released automatically.')}
        stats={
          <>
            <HeroChip icon={CalendarClock} value={confirmed.data ?? '—'} label={t('confirmed')} />
            <HeroChip icon={CalendarCheck} value={completed.data ?? '—'} label={t('completed')} />
            <HeroChip icon={CalendarX2} value={expired.data ?? '—'} label={t('no-shows')} />
          </>
        }
        actions={
          <div className="rounded-xl border border-white/10 bg-white/[0.07] p-1 backdrop-blur-md">
            <Segmented
              value={view}
              onChange={setView}
              size="sm"
              layoutId="reservation-view"
              options={[
                { value: 'schedule', label: <span className="inline-flex items-center gap-1.5"><Rows3 className="size-3.5" /> {t('Day schedule')}</span> },
                { value: 'list', label: <span className="inline-flex items-center gap-1.5"><LayoutList className="size-3.5" /> {t('List')}</span> },
              ]}
            />
          </div>
        }
      />

      <AnimatePresence mode="wait">
        <motion.div
          key={view}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.3, ease }}
        >
          {view === 'schedule' ? <DaySchedule onOpen={setOpenId} /> : <ReservationList onOpen={setOpenId} />}
        </motion.div>
      </AnimatePresence>

      <ReservationSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}

/* ================================================================ day schedule */

const HOURS = Array.from({ length: 25 }, (_, h) => h)
const blockTone = {
  confirmed: 'border-volt/60 bg-volt-soft text-fg',
  pending: 'border-info/50 bg-info-soft text-fg',
  completed: 'border-ok/40 bg-ok-soft text-fg',
  expired: 'border-warn/50 bg-[repeating-linear-gradient(135deg,var(--warn-soft)_0_6px,transparent_6px_12px)] text-fg',
  cancelled: 'border-line-strong bg-surface-2 text-muted line-through decoration-muted/60',
}

function DaySchedule({ onOpen }) {
  const t = useT()
  const { can } = useAuth()
  const [day, setDay] = useState(() => toISODate(new Date()))
  const isToday = day === toISODate(new Date())
  const now = useNow(30_000, isToday)
  const chargers = useAllChargers()
  const scroller = useRef(null)

  const reservations = useQuery({
    queryKey: ['reservations', 'day', day],
    queryFn: async () => {
      const first = await unwrap(api.get('/admin/reservations', { params: { date: day } })).then((d) => d.reservations)
      const rest = await Promise.all(
        Array.from({ length: Math.max(0, first.last_page - 1) }, (_, i) =>
          unwrap(api.get('/admin/reservations', { params: { date: day, page: i + 2 } })).then((d) => d.reservations.data),
        ),
      )
      return [...first.data, ...rest.flat()]
    },
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  })

  // One row per charger; staff without chargers.view get rows from the bookings themselves.
  const rows = useMemo(() => {
    const list = reservations.data ?? []
    const base = can('chargers.view') && chargers.data
      ? chargers.data.map((c) => ({ id: c.id, code: c.code, station: c.station?.name }))
      : [...new Map(list.map((r) => [r.charger_id, { id: r.charger_id, code: r.charger?.code, station: r.station?.name }])).values()]
    return base
      .map((c) => ({ ...c, items: list.filter((r) => r.charger_id === c.id) }))
      .sort((a, b) => (a.station ?? '').localeCompare(b.station ?? '') || a.code.localeCompare(b.code))
  }, [chargers.data, reservations.data, can])

  // Scroll the timeline so the current hour (or 07:00) is in view.
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const hour = isToday ? new Date().getHours() - 2 : 7
    el.scrollTo({ left: (Math.max(0, hour) / 24) * el.scrollWidth, behavior: 'smooth' })
  }, [day, isToday, rows.length])

  const shift = (days) => {
    const d = new Date(`${day}T12:00:00`)
    d.setDate(d.getDate() + days)
    setDay(toISODate(d))
  }
  const dayStart = new Date(`${day}T00:00:00`).getTime()
  const pct = (t) => ((new Date(t).getTime() - dayStart) / 86_400_000) * 100
  const nowPct = isToday ? ((now - dayStart) / 86_400_000) * 100 : null
  const total = reservations.data?.length ?? 0

  return (
    <Card spotlight={false} className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <div className="flex items-center gap-1">
          <button onClick={() => shift(-1)} className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg" aria-label={t('Previous day')}>
            <ChevronLeft className="rtl:-scale-x-100 size-4" />
          </button>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={day}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
              className="min-w-44 text-center font-display text-[15px] font-semibold text-fg"
            >
              {longDate(`${day}T12:00:00`, { weekday: 'long', day: 'numeric', month: 'long' })}
            </motion.div>
          </AnimatePresence>
          <button onClick={() => shift(1)} className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-fg" aria-label={t('Next day')}>
            <ChevronRight className="rtl:-scale-x-100 size-4" />
          </button>
        </div>
        {!isToday && (
          <button onClick={() => setDay(toISODate(new Date()))} className="rounded-xl border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-fg">
            {t('Today')}
          </button>
        )}
        <input
          type="date"
          value={day}
          onChange={(e) => e.target.value && setDay(e.target.value)}
          className="h-9 rounded-xl border border-line-strong bg-surface px-3 text-sm text-fg outline-none focus:border-volt"
          aria-label={t('Pick a day')}
        />
        <span className="ms-auto text-sm text-muted">
          {reservations.isFetching && !reservations.isLoading ? t('Updating…') : total === 1 ? t('1 booking') : t('{count} bookings', { count: total })}
        </span>
      </div>

      {reservations.isLoading ? (
        <div className="space-y-2 p-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-12 rounded-xl" />
          ))}
        </div>
      ) : reservations.isError && !reservations.data ? (
        <ErrorState error={reservations.error} onRetry={() => reservations.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={CalendarClock} title={t('Nothing booked')} description={t('No reservations on this day.')} />
      ) : (
        <div dir="ltr" className="flex">
          {/* charger labels */}
          <div className="w-40 shrink-0 border-e border-line sm:w-52">
            <div className="h-9 border-b border-line" />
            {rows.map((r) => (
              <div key={r.id} className="flex h-14 flex-col justify-center border-b border-line/60 px-4 last:border-0">
                <div className="truncate font-display text-sm font-semibold text-fg">{r.code}</div>
                <div className="truncate text-[11px] text-muted">{r.station}</div>
              </div>
            ))}
          </div>

          {/* timeline */}
          <div ref={scroller} className="min-w-0 flex-1 overflow-x-auto">
            <div className="relative min-w-[2400px]">
              <div className="flex h-9 border-b border-line">
                {HOURS.slice(0, 24).map((h) => (
                  <div key={h} className="flex-1 border-s border-line/50 px-1.5 pt-2 text-[11px] font-semibold text-muted first:border-0">
                    {String(h).padStart(2, '0')}:00
                  </div>
                ))}
              </div>
              {rows.map((r, ri) => (
                <div key={r.id} className="relative h-14 border-b border-line/60 last:border-0">
                  <div className="absolute inset-0 flex" aria-hidden>
                    {HOURS.slice(0, 24).map((h) => (
                      <div key={h} className={cn('flex-1 border-s border-line/40 first:border-0', (h < 6 || h >= 22) && 'bg-surface-2/40')} />
                    ))}
                  </div>
                  {r.items.map((res, i) => {
                    const left = Math.max(0, pct(res.start_time))
                    const width = Math.max(1.2, Math.min(100, pct(res.end_time)) - left)
                    return (
                      <motion.button
                        key={res.id}
                        initial={{ opacity: 0, scaleX: 0 }}
                        animate={{ opacity: 1, scaleX: 1 }}
                        transition={{ delay: 0.1 + ri * 0.04 + i * 0.05, duration: 0.5, ease }}
                        whileHover={{ y: -2, zIndex: 5 }}
                        onClick={() => onOpen(res.id)}
                        style={{ left: `${left}%`, width: `${width}%`, originX: 0 }}
                        className={cn(
                          'absolute top-2 bottom-2 overflow-hidden rounded-lg border px-2 text-start shadow-card transition-shadow hover:shadow-glow',
                          blockTone[res.status] ?? blockTone.pending,
                        )}
                        title={`${res.user?.full_name} · ${time(res.start_time)}–${time(res.end_time)} · ${t(STATUS_LABEL[res.status] ?? res.status)}`}
                      >
                        <div className="truncate text-[11px] leading-tight font-semibold">{res.user?.full_name}</div>
                        <div className="truncate text-[10px] leading-tight text-muted">
                          {time(res.start_time)}–{time(res.end_time)}
                        </div>
                      </motion.button>
                    )
                  })}
                </div>
              ))}

              {nowPct !== null && nowPct >= 0 && nowPct <= 100 && (
                <div className="pointer-events-none absolute top-0 bottom-0 z-10" style={{ left: `${nowPct}%` }} aria-hidden>
                  <div className="absolute top-0 bottom-0 w-px bg-bad shadow-[0_0_8px_var(--bad)]" />
                  <div className="absolute top-1 -left-[22px] rounded-md bg-bad px-1.5 py-0.5 text-[10px] font-bold text-primary-fg">
                    {time(now)}
                  </div>
                  <motion.div
                    className="absolute top-9 -left-[4px] size-2 rounded-full bg-bad"
                    animate={{ scale: [1, 1.8, 1], opacity: [1, 0.5, 1] }}
                    transition={{ duration: 1.6, repeat: Infinity }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-4 border-t border-line px-5 py-3 text-[11px] font-semibold text-muted">
        {['confirmed', 'completed', 'expired', 'cancelled'].map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={cn('size-3 rounded border', blockTone[s])} /> {t(STATUS_LABEL[s])}
          </span>
        ))}
      </div>
    </Card>
  )
}

/* ================================================================ list */

function ReservationList({ onOpen }) {
  const t = useT()
  const { station: myStation } = useAuth()
  const stations = useStationOptions()
  const [filters, setFilters] = useState({ status: '', station_id: '', date: '' })
  const [page, setPage] = useState(1)
  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v }))
  useEffect(() => setPage(1), [filters])

  const list = useQuery({
    queryKey: ['reservations', 'list', filters, page],
    queryFn: () =>
      unwrap(api.get('/admin/reservations', { params: Object.fromEntries(Object.entries({ ...filters, page }).filter(([, v]) => v !== '')) })).then(
        (d) => d.reservations,
      ),
    placeholderData: keepPreviousData,
  })

  const columns = [
    {
      key: 'id',
      header: t('Booking'),
      cell: (r) => (
        <div>
          <div className="font-display font-semibold text-fg">#{r.id}</div>
          <div className="text-xs whitespace-nowrap text-muted">{dateTime(r.start_time)}</div>
        </div>
      ),
    },
    {
      key: 'driver',
      header: t('Driver'),
      cell: (r) => (
        <div>
          <div className="max-w-[180px] truncate font-medium text-fg">{r.user?.full_name}</div>
          <div className="text-xs text-muted">{r.vehicle ? `${r.vehicle.manufacturer} ${r.vehicle.model}` : ''}</div>
        </div>
      ),
    },
    {
      key: 'where',
      header: t('Station · charger'),
      cell: (r) => (
        <div>
          <div className="max-w-[200px] truncate text-fg">{r.station?.name}</div>
          <div className="text-xs text-muted">{r.charger?.code}</div>
        </div>
      ),
    },
    {
      key: 'slot',
      header: t('Slot'),
      cell: (r) => (
        <span className="whitespace-nowrap text-muted tabular">
          {time(r.start_time)}–{time(r.end_time)}
        </span>
      ),
    },
    { key: 'status', header: t('Status'), cell: (r) => <ReservationStatus status={r.status} /> },
  ]

  return (
    <Card spotlight={false}>
      <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
        <Segmented
          value={filters.status}
          onChange={(v) => set('status', v)}
          options={STATUSES.map((s) => ({ value: s, label: t(STATUS_LABEL[s]) }))}
          size="sm"
          layoutId="reservation-status"
          className="lg:w-[520px]"
        />
        {!myStation && (
          <Select value={filters.station_id} onChange={(e) => set('station_id', e.target.value)} className="lg:w-56" aria-label={t('Station')}>
            <option value="">{t('All stations')}</option>
            {stations.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}
        <input
          type="date"
          value={filters.date}
          onChange={(e) => set('date', e.target.value)}
          className="h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-fg outline-none focus:border-volt"
          aria-label={t('Day')}
        />
      </div>
      {list.isError && !list.data ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : (
        <DataTable
          columns={columns}
          rows={list.data?.data}
          loading={list.isLoading}
          dim={list.isPlaceholderData}
          onRowClick={(r) => onOpen(r.id)}
          empty={<EmptyState icon={CalendarClock} title={t('No reservations match')} description={t('Try another filter.')} />}
          mobile={(r) => (
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-fg">{r.user?.full_name}</div>
                <div className="truncate text-xs text-muted">
                  {r.charger?.code} · {dateTime(r.start_time)}
                </div>
              </div>
              <ReservationStatus status={r.status} />
            </div>
          )}
        />
      )}
      <div className="border-t border-line px-5 py-3">
        <Pagination meta={list.data} onPage={setPage} />
      </div>
    </Card>
  )
}
