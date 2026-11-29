import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { CarFront, Plus, PlugZap, Wrench, Zap } from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Select, Segmented } from '../../components/ui/Field'
import { Skeleton } from '../../components/ui/Skeleton'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { ChargerTile } from './ChargerTile'
import { useChargerActions } from './ChargerActions'
import { useAllChargers, useStationOptions } from './queries'
import { api, unwrap } from '../../lib/api'
import { photos } from '../../lib/photos'
import { CHARGER_STATUS } from '../../lib/chargers'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

/** Renders a translated sentence, wrapping its **marked** part with `wrap`. */
const rich = (text, wrap) => text.split('**').map((part, i) => (i % 2 ? wrap(part, i) : part))

const statusOptions = [{ value: '', label: 'All' }, ...Object.entries(CHARGER_STATUS).map(([value, m]) => ({ value, label: m.label }))]

export default function ChargersPage() {
  const t = useT()
  const { can, station: myStation } = useAuth()
  const [stationId, setStationId] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const actions = useChargerActions({ stationId: stationId ? Number(stationId) : undefined })
  const stations = useStationOptions()

  useEffect(() => setPage(1), [stationId, status])

  const chargers = useQuery({
    queryKey: ['chargers', { stationId, status, page }],
    queryFn: () =>
      unwrap(api.get('/admin/chargers', { params: { station_id: stationId || undefined, status: status || undefined, page } })).then(
        (d) => d.chargers,
      ),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  })

  // Network-wide counts per status for the hero (unfiltered).
  const all = useAllChargers()
  const counts = useMemo(() => {
    const list = all.data ?? []
    const n = (...st) => list.filter((c) => st.includes(c.status)).length
    return { total: list.length, free: n('available'), inUse: n('busy', 'reserved'), waiting: n('charging_completed'), down: n('maintenance', 'out_of_service') }
  }, [all.data])

  const list = chargers.data?.data ?? []

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.chargers}
        position="60% 50%"
        eyebrow={t('Operations')}
        title={t('Chargers')}
        description={
          myStation
            ? t('Every charger at {station}, updated live.', { station: myStation.name })
            : t('Every charger in the network, updated live as sessions start and finish.')
        }
        stats={
          <>
            <HeroChip icon={PlugZap} value={counts.total} label={t('chargers')} />
            <HeroChip icon={Zap} value={counts.free} label={t('available')} />
            <HeroChip icon={CarFront} value={counts.waiting} label={t('awaiting departure')} />
            <HeroChip icon={Wrench} value={counts.down} label={t('out of use')} />
          </>
        }
        actions={
          can('chargers.create') && (
            <Button onClick={() => actions.open('create')}>
              <Plus className="size-4" /> {t('Add charger')}
            </Button>
          )
        }
      />

      {counts.waiting > 0 && can('chargers.update') && (
        <motion.button
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={() => setStatus('charging_completed')}
          className="flex w-full items-center gap-3 rounded-2xl border border-info/30 bg-info-soft px-4 py-3 text-start text-sm text-info transition-colors hover:border-info/60"
        >
          <CarFront className="size-5 shrink-0" />
          <span className="flex-1">
            {rich(
              counts.waiting === 1
                ? t('**1 charger has finished charging** and is waiting for staff to confirm the car has left.')
                : t('**{count} chargers have finished charging** and are waiting for staff to confirm the car has left.', {
                    count: counts.waiting,
                  }),
              (part, i) => (
                <b key={i}>{part}</b>
              ),
            )}
          </span>
          <span className="font-semibold underline-offset-2 hover:underline">{t('Show')}</span>
        </motion.button>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card lg:flex-row lg:items-center">
        {!myStation && (
          <Select value={stationId} onChange={(e) => setStationId(e.target.value)} className="lg:w-64" aria-label={t('Filter by station')}>
            <option value="">{t('All stations')}</option>
            {stations.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}
        <div className="min-w-0 flex-1 overflow-x-auto">
          <Segmented value={status} onChange={setStatus} options={statusOptions.map((o) => ({ ...o, label: t(o.label) }))}
            size="sm" layoutId="charger-status-filter" className="min-w-max" />
        </div>
      </div>

      {chargers.isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-[196px] rounded-2xl" />
          ))}
        </div>
      ) : chargers.isError && !chargers.data ? (
        <Card>
          <ErrorState error={chargers.error} onRetry={() => chargers.refetch()} retrying={chargers.isFetching} />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            icon={PlugZap}
            title={t('No chargers match')}
            description={status || stationId ? t('Try another filter.') : t('Add a charger to a station to get started.')}
          />
        </Card>
      ) : (
        <motion.div
          key={`${stationId}-${status}-${page}`}
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.05 } } }}
          className={cn('grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4', chargers.isPlaceholderData && 'opacity-60')}
        >
          {list.map((c) => (
            <ChargerTile key={c.id} charger={c} onAction={actions.open} showStation />
          ))}
        </motion.div>
      )}
      <Pagination meta={chargers.data} onPage={setPage} />

      {actions.element}
    </div>
  )
}
