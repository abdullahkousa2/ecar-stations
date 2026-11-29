import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, Clock, MapPin, MapPinned, Navigation, Plus, PlugZap, Search, Zap } from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button, buttonClass } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Field'
import { Skeleton } from '../../components/ui/Skeleton'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { StationMap } from '../../components/map/StationMap'
import { StationForm } from './StationForm'
import { api, unwrap } from '../../lib/api'
import { useDebounced } from '../../lib/hooks'
import { photos } from '../../lib/photos'
import { STATION_STATUS } from '../../lib/chargers'
import { useAuth } from '../../providers/AuthProvider'
import { useSpotlight } from '../../motion/interactive'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
/** Renders a translated sentence, wrapping its **marked** part with `wrap`. */
const rich = (text, wrap) => text.split('**').map((part, i) => (i % 2 ? wrap(part, i) : part))

const statusFilters = [
  { value: '', label: 'All' },
  ...Object.entries(STATION_STATUS).map(([value, m]) => ({ value, label: m.label })),
]

export default function StationsList() {
  const t = useT()
  const { can } = useAuth()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const q = useDebounced(search.trim(), 300)

  useEffect(() => setPage(1), [q, status])

  const stations = useQuery({
    queryKey: ['stations', { q, status, page }],
    queryFn: () => unwrap(api.get('/admin/stations', { params: { search: q || undefined, status: status || undefined, page } })),
    placeholderData: keepPreviousData,
    refetchInterval: 20_000, // availability changes as sessions start and stop
  })

  const meta = stations.data?.stations
  const list = meta?.data ?? []
  const selected = list.find((s) => s.id === selectedId) ?? null
  const totals = useMemo(
    () => ({
      chargers: list.reduce((n, s) => n + (s.chargers_count ?? 0), 0),
      free: list.reduce((n, s) => n + (s.available_chargers_count ?? 0), 0),
    }),
    [list],
  )

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.stations}
        position="70% 55%"
        eyebrow={t('Operations')}
        title={t('Stations')}
        description={t('Every location in the network, with live charger availability on the map.')}
        stats={
          <>
            <HeroChip icon={MapPinned} value={meta?.total ?? '—'} label={t('stations')} />
            <HeroChip icon={PlugZap} value={totals.chargers} label={t('chargers')} />
            <HeroChip icon={Zap} value={totals.free} label={t('free right now')} />
          </>
        }
        actions={
          can('stations.create') && (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="size-4" /> {t('Add station')}
            </Button>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(340px,420px)_1fr]">
        {/* list */}
        <div className="order-2 space-y-3 lg:order-1">
          <div className="space-y-3 rounded-2xl border border-line bg-surface p-3 shadow-card">
            <label className="flex h-10 items-center gap-2.5 rounded-xl border border-line-strong bg-surface px-3 focus-within:border-volt focus-within:ring-4 focus-within:ring-volt-soft">
              <Search className="size-4 text-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('Search stations…')}
                className="h-full w-full bg-transparent text-sm text-fg outline-none placeholder:text-muted/70"
                aria-label={t('Search stations')}
              />
            </label>
            <Segmented value={status} onChange={setStatus} options={statusFilters.map((o) => ({ ...o, label: t(o.label) }))} size="sm" layoutId="station-status-filter" />
          </div>

          {stations.isLoading ? (
            [0, 1, 2].map((i) => <Skeleton key={i} className="h-[132px] rounded-2xl" />)
          ) : stations.isError && !stations.data ? (
            <Card>
              <ErrorState error={stations.error} onRetry={() => stations.refetch()} retrying={stations.isFetching} />
            </Card>
          ) : list.length === 0 ? (
            <Card>
              <EmptyState
                icon={MapPinned}
                title={t('No stations found')}
                description={q || status ? t('Try a different search or filter.') : t('Add the first station to get started.')}
              />
            </Card>
          ) : (
            <motion.ul
              initial="hidden"
              animate="show"
              variants={{ show: { transition: { staggerChildren: 0.06 } } }}
              className={cn('space-y-3 transition-opacity', stations.isPlaceholderData && 'opacity-60')}
            >
              {list.map((s) => (
                <StationCard key={s.id} station={s} selected={s.id === selectedId} onSelect={() => setSelectedId(s.id)} />
              ))}
            </motion.ul>
          )}
          <Pagination meta={meta} onPage={setPage} className="px-1" />
        </div>

        {/* map */}
        <Card spotlight={false} className="relative order-1 h-[360px] overflow-hidden p-0 lg:sticky lg:top-24 lg:order-2 lg:h-[calc(100dvh-8rem)] lg:min-h-[520px]">
          <StationMap stations={list} selectedId={selectedId} onSelect={setSelectedId} />
          <MapLegend />
          <SelectedStation station={selected} onClose={() => setSelectedId(null)} />
        </Card>
      </div>

      <StationForm open={formOpen} onClose={() => setFormOpen(false)} onSaved={(s) => setSelectedId(s.id)} />
    </div>
  )
}

function StationCard({ station: s, selected, onSelect }) {
  const t = useT()
  const spotlight = useSpotlight()
  const ref = useRef(null)
  const total = s.chargers_count ?? 0
  const free = s.available_chargers_count ?? 0
  const meta = STATION_STATUS[s.status] ?? STATION_STATUS.inactive

  // Bring the card into view when its pin is clicked on the map.
  useEffect(() => {
    if (selected) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [selected])

  return (
    <motion.li ref={ref} variants={{ hidden: { opacity: 0, x: -16 }, show: { opacity: 1, x: 0, transition: { duration: 0.5, ease } } }}>
      <div
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        onClick={onSelect}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect())}
        onPointerMove={spotlight}
        className={cn(
          'spotlight group relative cursor-pointer rounded-2xl border bg-surface p-4 shadow-card transition-[border-color,box-shadow] duration-300',
          selected ? 'border-volt/70 shadow-glow' : 'border-line hover:border-line-strong',
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-[15px] font-semibold tracking-tight text-fg">{s.name}</h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
              <MapPin className="size-3 shrink-0" />
              <span className="truncate">
                {s.address}, {s.city}
              </span>
            </p>
          </div>
          <Badge tone={meta.tone} dot>
            {t(meta.label)}
          </Badge>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-muted">
              {rich(t('**{free}** of {total} chargers free', { free, total }), (part, i) => (
                <span key={i} className="font-display text-lg font-semibold text-fg">
                  {part}
                </span>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1" aria-hidden>
              {Array.from({ length: total }, (_, i) => (
                <motion.span
                  key={i}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ delay: 0.2 + i * 0.05, duration: 0.3 }}
                  className={cn('h-4 w-2 origin-bottom rounded-full', i < free ? 'bg-volt shadow-[0_0_8px_var(--volt)]' : 'bg-surface-3')}
                />
              ))}
            </div>
          </div>
          <Link
            to={`/stations/${s.id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            {t('Details')} <ArrowUpRight className="rtl:-scale-x-100 size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
        </div>
      </div>
    </motion.li>
  )
}

function MapLegend() {
  const t = useT()
  const items = [
    ['var(--volt)', 'Chargers free'],
    ['var(--warn)', 'All in use'],
    ['var(--faint)', 'Closed'],
  ]
  return (
    <div className="pointer-events-none absolute end-3 bottom-7 z-10 hidden gap-3 sm:flex rounded-xl border border-line bg-surface/85 px-3 py-2 text-[11px] font-semibold text-muted shadow-card backdrop-blur-md">
      {items.map(([color, label]) => (
        <span key={label} className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: color }} />
          {t(label)}
        </span>
      ))}
    </div>
  )
}

function SelectedStation({ station, onClose }) {
  const t = useT()
  return (
    <AnimatePresence>
      {station && (
        <motion.div
          key={station.id}
          initial={{ opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
          className="absolute inset-x-3 bottom-3 z-10 rounded-2xl border border-line bg-surface/90 p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:top-3 sm:right-auto sm:bottom-auto sm:left-14 sm:w-[360px]"
        >
          <button onClick={onClose} className="absolute top-3 end-3 rounded-lg px-1.5 text-lg leading-none text-muted hover:text-fg" aria-label={t('Close')}>
            ×
          </button>
          <div className="pe-6">
            <h3 className="font-display text-base font-semibold text-fg">{station.name}</h3>
            <p className="mt-0.5 text-xs text-muted">
              {station.address}, {station.city}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-lg bg-volt-soft px-2 py-1 font-semibold text-volt-strong dark:text-volt">
              <Zap className="size-3" /> {t('{free}/{total} free', { free: station.available_chargers_count ?? 0, total: station.chargers_count ?? 0 })}
            </span>
            {station.working_hours && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-surface-2 px-2 py-1 font-medium text-muted">
                <Clock className="size-3" /> {station.working_hours}
              </span>
            )}
          </div>
          <div className="mt-4 flex gap-2">
            <Link to={`/stations/${station.id}`} className={buttonClass({ size: 'sm', className: 'flex-1' })}>
              {t('Open station')} <ArrowUpRight className="rtl:-scale-x-100 size-3.5" />
            </Link>
            {station.maps_url && (
              <a href={station.maps_url} target="_blank" rel="noreferrer" className={buttonClass({ variant: 'secondary', size: 'sm' })}>
                <Navigation className="size-3.5" /> {t('Directions')}
              </a>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
