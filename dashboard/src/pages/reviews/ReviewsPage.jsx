import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { MapPin, MessageSquareQuote, Star, Trash2 } from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card, CardHeader } from '../../components/ui/Card'
import { Select, Segmented } from '../../components/ui/Field'
import { Skeleton } from '../../components/ui/Skeleton'
import { Pagination } from '../../components/ui/Pagination'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Avatar } from '../../components/Avatar'
import { useStationOptions } from '../chargers/queries'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { useSpotlight } from '../../motion/interactive'
import { photos } from '../../lib/photos'
import { date } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]

/** Five stars; `value` can be fractional — the fill sweeps in from the left. */
export function Stars({ value = 0, size = 16, animate = true }) {
  const t = useT()
  return (
    <span className="relative inline-flex" aria-label={t('{value} out of 5', { value: Number(value).toFixed(1) })}>
      <span className="flex text-surface-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} style={{ width: size, height: size }} fill="currentColor" strokeWidth={0} />
        ))}
      </span>
      <motion.span
        className="absolute inset-y-0 start-0 flex overflow-hidden text-warn"
        initial={animate ? { width: 0 } : false}
        animate={{ width: `${(Number(value) / 5) * 100}%` }}
        transition={{ duration: 1, ease, delay: 0.2 }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} className="shrink-0" style={{ width: size, height: size }} fill="currentColor" strokeWidth={0} />
        ))}
      </motion.span>
    </span>
  )
}

export default function ReviewsPage() {
  const t = useT()
  const { can, station: myStation } = useAuth()
  const stations = useStationOptions()
  const [stationId, setStationId] = useState('')
  const [rating, setRating] = useState('')
  const [page, setPage] = useState(1)
  const [removing, setRemoving] = useState(null)
  useEffect(() => setPage(1), [stationId, rating])

  // Distribution: one cheap count per star value (respecting the station filter).
  const counts = useQueries({
    queries: [5, 4, 3, 2, 1].map((r) => ({
      queryKey: ['reviews', 'count', stationId, r],
      queryFn: () => unwrap(api.get('/admin/reviews', { params: { rating: r, station_id: stationId || undefined } })).then((d) => d.reviews.total),
    })),
  })
  const dist = [5, 4, 3, 2, 1].map((r, i) => ({ rating: r, count: counts[i].data ?? 0 }))
  const total = dist.reduce((n, d) => n + d.count, 0)
  const average = total ? dist.reduce((n, d) => n + d.rating * d.count, 0) / total : 0

  const perStation = useQuery({
    queryKey: ['reports', 'stations'],
    queryFn: () => unwrap(api.get('/admin/reports/stations')).then((d) => d.stations),
    enabled: can('reports.view'),
  })

  const reviews = useQuery({
    queryKey: ['reviews', 'list', stationId, rating, page],
    queryFn: () => unwrap(api.get('/admin/reviews', { params: { station_id: stationId || undefined, rating: rating || undefined, page } })).then((d) => d.reviews),
    placeholderData: keepPreviousData,
  })

  const remove = useApiMutation({
    mutationFn: (r) => unwrap(api.delete(`/admin/reviews/${r.id}`)),
    invalidate: [['reviews'], ['reports']],
    success: t('Review removed'),
    onSuccess: () => setRemoving(null),
  })

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.stations}
        position="75% 55%"
        eyebrow={t('Support')}
        title={t('Reviews')}
        description={t('What drivers say about each station after charging. Remove reviews that break the rules — ratings update instantly.')}
        stats={
          <>
            <HeroChip icon={Star} value={total ? average.toFixed(1) : '—'} label={t('average rating')} />
            <HeroChip icon={MessageSquareQuote} value={total} label={t('reviews')} />
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-end gap-3">
              <span className="font-display text-[56px] leading-none font-semibold tracking-tighter text-fg">{total ? average.toFixed(1) : '—'}</span>
              <div className="mb-1.5">
                <Stars value={average} size={18} />
                <div className="mt-1 text-xs text-muted">{total === 1 ? t('1 review') : t('{count} reviews', { count: total })}</div>
              </div>
            </div>
            <div className="mt-5 space-y-2">
              {dist.map((d, i) => (
                <button
                  key={d.rating}
                  onClick={() => setRating(rating === String(d.rating) ? '' : String(d.rating))}
                  className={cn('flex w-full items-center gap-3 rounded-lg px-1 py-0.5 text-xs transition-colors hover:bg-surface-2', rating === String(d.rating) && 'bg-surface-2')}
                >
                  <span className="flex w-7 items-center gap-0.5 font-semibold text-fg">
                    {d.rating} <Star className="size-3 text-warn" fill="currentColor" strokeWidth={0} />
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-3">
                    <motion.span
                      className="block h-full rounded-full bg-warn"
                      initial={{ width: 0 }}
                      animate={{ width: `${total ? (d.count / total) * 100 : 0}%` }}
                      transition={{ duration: 0.9, ease, delay: 0.1 + i * 0.07 }}
                    />
                  </span>
                  <span className="w-8 text-end text-muted tabular">{d.count}</span>
                </button>
              ))}
            </div>
          </Card>

          {perStation.data && (
            <Card>
              <CardHeader title={t('By station')} subtitle={t('Average rating')} />
              <div className="space-y-1 p-3">
                {perStation.data
                  .filter((s) => s.reviews_avg_rating)
                  .sort((a, b) => b.reviews_avg_rating - a.reviews_avg_rating)
                  .map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setStationId(stationId === String(s.id) ? '' : String(s.id))}
                      className={cn('flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-start transition-colors hover:bg-surface-2', stationId === String(s.id) && 'bg-surface-2')}
                    >
                      <span className="truncate text-sm font-medium text-fg">{s.name}</span>
                      <span className="flex shrink-0 items-center gap-2">
                        <Stars value={s.reviews_avg_rating} size={12} />
                        <span className="text-xs font-semibold text-fg">{Number(s.reviews_avg_rating).toFixed(1)}</span>
                      </span>
                    </button>
                  ))}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card sm:flex-row sm:items-center">
            {!myStation && (
              <Select value={stationId} onChange={(e) => setStationId(e.target.value)} className="sm:w-60" aria-label={t('Station')}>
                <option value="">{t('All stations')}</option>
                {stations.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            )}
            <Segmented
              value={rating}
              onChange={setRating}
              size="sm"
              layoutId="review-rating"
              className="flex-1"
              options={[{ value: '', label: t('Any') }, ...[5, 4, 3, 2, 1].map((r) => ({ value: String(r), label: `${r} ★` }))]}
            />
          </div>

          {reviews.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-40 rounded-2xl" />
              ))}
            </div>
          ) : reviews.isError ? (
            <Card>
              <ErrorState error={reviews.error} onRetry={() => reviews.refetch()} />
            </Card>
          ) : !reviews.data?.data.length ? (
            <Card>
              <EmptyState icon={MessageSquareQuote} title={t('No reviews here')} description={t('Try another station or rating.')} />
            </Card>
          ) : (
            <motion.div
              key={`${stationId}-${rating}-${page}`}
              initial="hidden"
              animate="show"
              variants={{ show: { transition: { staggerChildren: 0.05 } } }}
              className={cn('grid gap-4 md:grid-cols-2', reviews.isPlaceholderData && 'opacity-60')}
            >
              {reviews.data.data.map((r) => (
                <ReviewCard key={r.id} review={r} onRemove={can('stations.update') ? () => setRemoving(r) : null} />
              ))}
            </motion.div>
          )}
          <Pagination meta={reviews.data} onPage={setPage} />
        </div>
      </div>

      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={() => remove.mutate(removing)}
        loading={remove.isPending}
        icon={Trash2}
        title={t('Remove this review?')}
        description={
          removing
            ? t('{name}’s {rating}-star review of {station} is deleted and the station’s rating recalculated.', {
                name: removing.user?.full_name,
                rating: removing.rating,
                station: removing.station?.name,
              })
            : ''
        }
        confirmLabel={t('Remove review')}
      />
    </div>
  )
}

function ReviewCard({ review: r, onRemove }) {
  const t = useT()
  const spotlight = useSpotlight()
  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.45, ease } } }}
      whileHover={{ y: -3 }}
      onPointerMove={spotlight}
      className="spotlight group relative flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <Avatar name={r.user?.full_name} size={36} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-fg">{r.user?.full_name}</div>
          <div className="flex items-center gap-2">
            <Stars value={r.rating} size={13} />
            <span className="text-xs text-muted">{date(r.created_at)}</span>
          </div>
        </div>
        {onRemove && (
          <button
            onClick={onRemove}
            className="rounded-lg p-1.5 text-muted opacity-0 transition-all group-hover:opacity-100 hover:bg-bad-soft hover:text-bad focus-visible:opacity-100"
            aria-label={t('Remove review')}
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      <p className={cn('mt-3 flex-1 text-sm leading-relaxed', r.comment ? 'text-fg' : 'text-muted italic')}>
        {r.comment ? t('“{text}”', { text: r.comment }) : t('Rated without a comment.')}
      </p>
      <Link to={`/stations/${r.station_id}`} className="mt-4 inline-flex items-center gap-1 self-start rounded-lg bg-surface-2 px-2 py-1 text-xs font-semibold text-muted hover:text-fg">
        <MapPin className="size-3" /> {r.station?.name}
      </Link>
    </motion.div>
  )
}
