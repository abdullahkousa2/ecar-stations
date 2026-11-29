import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import {
  ArrowLeft,
  BatteryCharging,
  Clock,
  DollarSign,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Plus,
  PlugZap,
  Sparkles,
  Star,
  Trash2,
  Zap,
} from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card, CardHeader } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button, buttonClass } from '../../components/ui/Button'
import { Menu } from '../../components/ui/Menu'
import { Skeleton } from '../../components/ui/Skeleton'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Odometer } from '../../components/Odometer'
import { StationMap } from '../../components/map/StationMap'
import { ChargerTile } from '../chargers/ChargerTile'
import { useChargerActions } from '../chargers/ChargerActions'
import { StationForm } from './StationForm'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { photos } from '../../lib/photos'
import { STATION_STATUS, CHARGER_STATUS } from '../../lib/chargers'
import { money, number } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { useT } from '../../i18n'

const fmtOne = (v) => number(v)
const fmtMoney = (v) => money(v)

export default function StationDetail() {
  const t = useT()
  const { id } = useParams()
  const navigate = useNavigate()
  const { can } = useAuth()
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const chargerActions = useChargerActions({ stationId: Number(id) })

  const station = useQuery({
    queryKey: ['station', id],
    queryFn: () => unwrap(api.get(`/admin/stations/${id}`)).then((d) => d.station),
    refetchInterval: 15_000, // charger states change as sessions run
  })

  // 30-day performance for this station (same numbers as the Stations report).
  const stats = useQuery({
    queryKey: ['reports', 'stations'],
    queryFn: () => unwrap(api.get('/admin/reports/stations')).then((d) => d.stations),
    enabled: can('reports.view'),
    select: (rows) => rows.find((r) => r.id === Number(id)),
  })

  const remove = useApiMutation({
    mutationFn: () => unwrap(api.delete(`/admin/stations/${id}`)),
    invalidate: [['stations'], ['dashboard']],
    success: t('Station deleted'),
    onSuccess: () => navigate('/stations', { replace: true }),
  })

  if (station.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-[260px] rounded-3xl" />
        <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
          <Skeleton className="h-[420px] rounded-2xl" />
          <Skeleton className="h-[420px] rounded-2xl" />
        </div>
      </div>
    )
  }
  if (station.isError) {
    return (
      <Card>
        <ErrorState error={station.error} onRetry={() => station.refetch()} retrying={station.isFetching} />
      </Card>
    )
  }

  const s = station.data
  const chargers = [...(s.chargers ?? [])].sort((a, b) => Number(a.power_kw) - Number(b.power_kw))
  const free = chargers.filter((c) => c.status === 'available').length
  const byStatus = Object.keys(CHARGER_STATUS)
    .map((k) => [k, chargers.filter((c) => c.status === k).length])
    .filter(([, n]) => n > 0)
  const meta = STATION_STATUS[s.status] ?? STATION_STATUS.inactive

  return (
    <div className="space-y-6">
      <Link to="/stations" className="group inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg">
        <ArrowLeft className="rtl:-scale-x-100 size-4 transition-transform group-hover:-translate-x-0.5" /> {t('All stations')}
      </Link>

      <PageHero
        photo={photos.stations}
        position="70% 55%"
        eyebrow={
          <span className="flex items-center gap-2">
            {s.city} <Badge tone={meta.tone} dot className="border-white/10">{t(meta.label)}</Badge>
          </span>
        }
        title={s.name}
        description={s.description || `${s.address}, ${s.city}`}
        stats={
          <>
            <HeroChip icon={Zap} value={`${free}/${chargers.length}`} label={t('chargers free')} />
            {stats.data && (
              <>
                <HeroChip icon={BatteryCharging} value={<Odometer value={stats.data.sessions_count} />} label={t('sessions · 30 d')} />
                <HeroChip icon={PlugZap} value={<Odometer value={Number(stats.data.energy_kwh ?? 0)} format={fmtOne} />} label={t('kWh · 30 d')} />
                <HeroChip icon={DollarSign} value={<Odometer value={Number(stats.data.revenue ?? 0)} format={fmtMoney} />} label={t('revenue · 30 d')} />
                {stats.data.reviews_avg_rating && (
                  <HeroChip icon={Star} value={Number(stats.data.reviews_avg_rating).toFixed(1)} label={t('rating')} />
                )}
              </>
            )}
          </>
        }
        actions={
          <>
            {can('stations.update') && (
              <Button variant="secondary" onClick={() => setEditOpen(true)}>
                <Pencil className="size-4" /> {t('Edit station')}
              </Button>
            )}
            {can('stations.delete') && (
              <Menu label={t('More station actions')} items={[{ label: t('Delete station'), icon: Trash2, tone: 'danger', onClick: () => setDeleteOpen(true) }]} />
            )}
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader
            title={t('Chargers')}
            subtitle={
              <span className="flex flex-wrap gap-x-3 gap-y-1">
                {byStatus.map(([k, n]) => (
                  <span key={k}>
                    {t('{count} {status}', { count: n, status: t(CHARGER_STATUS[k].label).toLowerCase() })}
                  </span>
                ))}
              </span>
            }
            action={
              can('chargers.create') && (
                <Button size="sm" onClick={() => chargerActions.open('create')}>
                  <Plus className="size-3.5" /> {t('Add charger')}
                </Button>
              )
            }
          />
          <div className="p-5">
            {chargers.length === 0 ? (
              <EmptyState
                icon={PlugZap}
                title={t('No chargers yet')}
                description={t('Add the first charger so drivers can start charging here.')}
              />
            ) : (
              <motion.div
                initial="hidden"
                animate="show"
                variants={{ show: { transition: { staggerChildren: 0.06 } } }}
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3"
              >
                {chargers.map((c) => (
                  <ChargerTile key={c.id} charger={{ ...c, station: { id: s.id, name: s.name } }} onAction={chargerActions.open} />
                ))}
              </motion.div>
            )}
          </div>
        </Card>

        <div className="space-y-4">
          <Card spotlight={false} className="overflow-hidden p-0">
            <div className="h-56">
              <StationMap stations={[{ ...s, chargers_count: chargers.length, available_chargers_count: free }]} selectedId={s.id} />
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-muted">
              <span className="tabular">
                {Number(s.latitude).toFixed(5)}, {Number(s.longitude).toFixed(5)}
              </span>
              {s.maps_url && (
                <a href={s.maps_url} target="_blank" rel="noreferrer" className={buttonClass({ variant: 'ghost', size: 'sm' })}>
                  <Navigation className="size-3.5" /> {t('Directions')}
                </a>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="font-display text-[15px] font-semibold text-fg">{t('Details')}</h3>
            <dl className="mt-4 space-y-3.5 text-sm">
              <Detail icon={MapPin} label={t('Address')} value={`${s.address}, ${s.city}`} />
              <Detail icon={Clock} label={t('Opening hours')} value={s.working_hours || t('Not set')} />
              <Detail icon={Phone} label={t('Contact')} value={s.contact_info || t('Not set')} />
            </dl>
            <div className="mt-5">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
                <Sparkles className="size-3.5" /> {t('Facilities')}
              </div>
              {s.facilities?.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {s.facilities.map((f, i) => (
                    <motion.span
                      key={f}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.3 + i * 0.05 }}
                      className="rounded-lg border border-line bg-surface-2 px-2.5 py-1 text-xs font-semibold text-fg"
                    >
                      {f}
                    </motion.span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">{t('None listed.')}</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {chargerActions.element}
      <StationForm open={editOpen} onClose={() => setEditOpen(false)} station={s} />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => remove.mutate()}
        loading={remove.isPending}
        icon={Trash2}
        title={t('Delete {name}?', { name: s.name })}
        description={t(
          'Only stations with no charging or reservation history can be deleted. Otherwise, set the station to inactive — it disappears from the driver app but keeps its records.',
        )}
        confirmLabel={t('Delete station')}
      />
    </div>
  )
}

function Detail({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="font-medium break-words text-fg">{value}</dd>
      </div>
    </div>
  )
}
