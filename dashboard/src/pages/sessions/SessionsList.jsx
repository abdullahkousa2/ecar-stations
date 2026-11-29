import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { BatteryCharging, CalendarDays, Gauge, History, X, Zap } from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card, CardHeader } from '../../components/ui/Card'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Select, Segmented } from '../../components/ui/Field'
import { DataTable } from '../../components/ui/DataTable'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Odometer } from '../../components/Odometer'
import { LiveSessionCard } from '../../components/LiveSessionCard'
import { useStationOptions } from '../chargers/queries'
import { api, unwrap } from '../../lib/api'
import { useActiveSessions } from '../../lib/queries'
import { photos } from '../../lib/photos'
import { dateTime, duration, money, number } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const STATUSES = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'failed', label: 'Failed' },
]
const fmtKw = (v) => Math.round(v).toLocaleString('en-US')

export default function SessionsList() {
  const t = useT()
  const navigate = useNavigate()
  const { station: myStation } = useAuth()
  const live = useActiveSessions()
  const stations = useStationOptions()
  const [filters, setFilters] = useState({ status: '', station_id: '', from: '', to: '' })
  const [page, setPage] = useState(1)
  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v }))
  const hasFilters = Object.values(filters).some(Boolean)

  useEffect(() => setPage(1), [filters])

  const sessions = useQuery({
    queryKey: ['sessions', 'list', filters, page],
    queryFn: () =>
      unwrap(
        api.get('/admin/charging-sessions', {
          params: Object.fromEntries(Object.entries({ ...filters, page }).filter(([, v]) => v !== '')),
        }),
      ).then((d) => d.charging_sessions),
    placeholderData: keepPreviousData,
    refetchInterval: filters.status === 'active' ? 5_000 : 20_000,
  })

  const columns = [
    {
      key: 'id',
      header: t('Session'),
      cell: (s) => (
        <div>
          <div className="font-display font-semibold text-fg">#{s.id}</div>
          <div className="text-xs whitespace-nowrap text-muted">{dateTime(s.start_time)}</div>
        </div>
      ),
    },
    {
      key: 'driver',
      header: t('Driver'),
      cell: (s) => (
        <div className="min-w-0">
          <div className="max-w-[180px] truncate font-medium text-fg">{s.user?.full_name ?? '—'}</div>
          <div className="text-xs text-muted">{s.vehicle ? `${s.vehicle.manufacturer} ${s.vehicle.model}` : ''}</div>
        </div>
      ),
    },
    {
      key: 'where',
      header: t('Station · charger'),
      cell: (s) => (
        <div className="min-w-0">
          <div className="max-w-[200px] truncate text-fg">{s.station?.name}</div>
          <div className="text-xs text-muted">{s.charger?.code}</div>
        </div>
      ),
    },
    { key: 'duration', header: t('Duration'), cell: (s) => <span className="whitespace-nowrap text-muted">{duration(s.duration_minutes)}</span> },
    {
      key: 'energy',
      header: t('Energy'),
      align: 'right',
      cell: (s) => <span className="font-medium whitespace-nowrap text-fg tabular">{number(s.energy_consumed_kwh)} kWh</span>,
    },
    { key: 'cost', header: t('Cost'), align: 'right', cell: (s) => <span className="font-semibold text-fg tabular">{money(s.total_cost)}</span> },
    { key: 'payment', header: t('Payment'), cell: (s) => (s.payment_status ? <StatusBadge status={s.payment_status} /> : <span className="text-xs text-muted">—</span>) },
    { key: 'status', header: t('Status'), cell: (s) => <StatusBadge status={s.status} /> },
  ]

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.sessions}
        position="50% 45%"
        eyebrow={t('Operations')}
        title={t('Charging sessions')}
        description={t('Every charge in the network — live ones update with each simulator tick; completed ones keep their full record.')}
        stats={
          <>
            <HeroChip icon={BatteryCharging} value={<Odometer value={live.count} />} label={t('charging now')} />
            <HeroChip icon={Gauge} value={<Odometer value={live.totalKw} format={fmtKw} />} label={t('kW drawn')} />
            <HeroChip icon={History} value={sessions.data?.total ?? '—'} label={hasFilters ? t('matching') : t('sessions recorded')} />
          </>
        }
      />

      {live.list.length > 0 && filters.status !== 'completed' && (
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2.5">
                {t('Charging right now')}
                <Badge tone="volt" dot pulse>
                  {t('{count} live', { count: live.count })}
                </Badge>
              </span>
            }
            subtitle={t('Open one to follow it second by second')}
          />
          <motion.div
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.07 } } }}
            className="grid grid-cols-1 gap-4 p-5 xl:grid-cols-2 2xl:grid-cols-3"
          >
            {live.list.map((s) => (
              <LiveSessionCard key={s.id} session={s} />
            ))}
          </motion.div>
        </Card>
      )}

      <Card spotlight={false}>
        <div className="flex flex-col gap-3 border-b border-line p-4 xl:flex-row xl:items-end">
          <Segmented value={filters.status} onChange={(v) => set('status', v)} options={STATUSES.map((o) => ({ ...o, label: t(o.label) }))} size="sm" layoutId="session-status" className="xl:w-[420px]" />
          {!myStation && (
            <Select value={filters.station_id} onChange={(e) => set('station_id', e.target.value)} className="xl:w-56" aria-label={t('Station')}>
              <option value="">{t('All stations')}</option>
              {stations.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
          <div className="flex items-center gap-2">
            <DateInput label={t('From')} value={filters.from} onChange={(v) => set('from', v)} max={filters.to || undefined} />
            <span className="text-muted">–</span>
            <DateInput label={t('To')} value={filters.to} onChange={(v) => set('to', v)} min={filters.from || undefined} />
          </div>
          {hasFilters && (
            <button
              onClick={() => setFilters({ status: '', station_id: '', from: '', to: '' })}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-fg xl:ms-auto"
            >
              <X className="size-4" /> {t('Clear')}
            </button>
          )}
        </div>

        {sessions.isError && !sessions.data ? (
          <ErrorState error={sessions.error} onRetry={() => sessions.refetch()} retrying={sessions.isFetching} />
        ) : (
          <DataTable
            columns={columns}
            rows={sessions.data?.data}
            loading={sessions.isLoading}
            dim={sessions.isPlaceholderData}
            onRowClick={(s) => navigate(`/sessions/${s.id}`)}
            empty={<EmptyState icon={Zap} title={t('No sessions match')} description={t('Try a wider date range or another status.')} />}
            mobile={(s) => (
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-semibold text-fg">#{s.id}</span>
                    <StatusBadge status={s.status} />
                  </div>
                  <div className="mt-1 truncate text-sm text-fg">{s.user?.full_name}</div>
                  <div className="truncate text-xs text-muted">
                    {s.station?.name} · {s.charger?.code} · {dateTime(s.start_time)}
                  </div>
                </div>
                <div className="shrink-0 text-end">
                  <div className="font-semibold text-fg">{money(s.total_cost)}</div>
                  <div className="text-xs text-muted">{number(s.energy_consumed_kwh)} kWh</div>
                </div>
              </div>
            )}
          />
        )}
        <div className="border-t border-line px-5 py-3">
          <Pagination meta={sessions.data} onPage={setPage} />
        </div>
      </Card>
    </div>
  )
}

function DateInput({ label, value, onChange, min, max }) {
  return (
    <label
      className={cn(
        'flex h-10 items-center gap-2 rounded-xl border bg-surface px-3 text-sm transition-colors focus-within:border-volt focus-within:ring-4 focus-within:ring-volt-soft',
        value ? 'border-volt/50' : 'border-line-strong',
      )}
    >
      <CalendarDays className="size-4 text-muted" />
      <span className="sr-only">{label}</span>
      <input
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent text-fg outline-none [color-scheme:inherit]"
        aria-label={label}
      />
    </label>
  )
}
