import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { ArrowUpRight, Ban, CalendarClock, CalendarX2, Car, CheckCheck, Clock, MapPin, Phone, User } from 'lucide-react'
import { Sheet } from '../../components/ui/Overlay'
import { Button } from '../../components/ui/Button'
import { Skeleton } from '../../components/ui/Skeleton'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ErrorState } from '../../components/ErrorState'
import { ReservationStatus } from './ReservationStatus'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { duration, longDate, time } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { useT } from '../../i18n'

const INVALIDATE = [['reservations'], ['chargers'], ['station'], ['stations'], ['dashboard']]

const ACTIONS = {
  cancel: {
    title: 'Cancel this reservation?',
    description: 'The driver loses the slot and the charger is released for others.',
    confirm: 'Cancel reservation',
    icon: Ban,
    tone: 'danger',
    request: (id) => api.patch(`/admin/reservations/${id}/cancel`),
    done: 'Reservation cancelled',
  },
  expired: {
    title: 'Mark as a no-show?',
    description: 'Use this when the driver didn’t turn up. The charger is released straight away.',
    confirm: 'Mark no-show',
    icon: CalendarX2,
    tone: 'danger',
    request: (id) => api.patch(`/admin/reservations/${id}/status`, { status: 'expired' }),
    done: 'Marked as a no-show',
  },
  completed: {
    title: 'Mark as completed?',
    description: 'Use this when the driver arrived and was served. The charger is released.',
    confirm: 'Mark completed',
    icon: CheckCheck,
    tone: 'default',
    request: (id) => api.patch(`/admin/reservations/${id}/status`, { status: 'completed' }),
    done: 'Reservation completed',
  },
}

export function ReservationSheet({ id, onClose }) {
  const t = useT()
  const { can } = useAuth()
  const [action, setAction] = useState(null)

  const query = useQuery({
    queryKey: ['reservations', 'detail', id],
    queryFn: () => unwrap(api.get(`/admin/reservations/${id}`)).then((d) => d.reservation),
    enabled: !!id,
  })
  const r = query.data

  const mutate = useApiMutation({
    mutationFn: (kind) => unwrap(ACTIONS[kind].request(id)),
    invalidate: INVALIDATE,
    success: (_, kind) => t(ACTIONS[kind].done),
    onSuccess: () => setAction(null),
  })

  const open = r && ['pending', 'confirmed'].includes(r.status)
  const started = r && new Date(r.start_time).getTime() <= Date.now()
  const canUpdate = can('reservations.update')
  const minutes = r ? (new Date(r.end_time) - new Date(r.start_time)) / 60000 : 0

  return (
    <Sheet
      open={!!id}
      onClose={onClose}
      title={r ? t('Reservation #{id}', { id: r.id }) : t('Reservation')}
      description={r ? longDate(r.start_time, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''}
      footer={
        open && canUpdate ? (
          <div className="flex w-full flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => setAction('cancel')}>
              <Ban className="size-4" /> {t('Cancel')}
            </Button>
            {r.status === 'confirmed' && started && (
              <Button variant="secondary" onClick={() => setAction('expired')}>
                <CalendarX2 className="size-4" /> {t('No-show')}
              </Button>
            )}
            {r.status === 'confirmed' && (
              <Button onClick={() => setAction('completed')}>
                <CheckCheck className="size-4" /> {t('Completed')}
              </Button>
            )}
          </div>
        ) : null
      }
    >
      {query.isLoading || !r ? (
        query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <div className="space-y-3">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        )
      ) : (
        <div className="space-y-5">
          {/* the slot, drawn as a little clock band */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-line bg-surface-2 p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-baseline gap-2 font-display text-3xl font-semibold tracking-tight text-fg">
                {time(r.start_time)}
                <span className="text-lg text-muted rtl:-scale-x-100">→</span>
                {time(r.end_time)}
              </div>
              <ReservationStatus status={r.status} />
            </div>
            <div className="mt-1 text-sm text-muted">{t('{duration} slot', { duration: duration(minutes) })}</div>
            {/* 24 h band reads left to right in both languages, like the day schedule */}
            <div dir="ltr" className="relative mt-4 h-2 rounded-full bg-surface-3">
              <motion.div
                className="absolute inset-y-0 rounded-full bg-gradient-to-r from-surge to-volt"
                style={{ left: `${(new Date(r.start_time).getHours() * 60 + new Date(r.start_time).getMinutes()) / 14.4}%` }}
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(1.5, minutes / 14.4)}%` }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
              />
            </div>
            <div dir="ltr" className="mt-1.5 flex justify-between text-[10px] text-muted">
              <span>00:00</span>
              <span>12:00</span>
              <span>24:00</span>
            </div>
          </motion.div>

          <dl className="space-y-3 text-sm">
            <Item icon={User} label={t('Driver')} value={r.user?.full_name} />
            <Item icon={Phone} label={t('Phone')} value={r.user?.phone} />
            <Item icon={Car} label={t('Vehicle')} value={r.vehicle ? `${r.vehicle.manufacturer} ${r.vehicle.model}` : '—'} />
            <Item icon={MapPin} label={t('Station')} value={r.station?.name} />
            <Item icon={CalendarClock} label={t('Charger')} value={r.charger?.code} />
            {r.reminded_at && <Item icon={Clock} label={t('Reminder sent')} value={time(r.reminded_at)} />}
          </dl>

          {r.charging_session ? (
            <Link
              to={`/sessions/${r.charging_session.id}`}
              className="flex items-center justify-between rounded-2xl border border-volt/40 bg-volt-soft px-4 py-3 text-sm font-semibold text-volt-strong transition-colors hover:border-volt dark:text-volt"
            >
              {t('Charged in session #{id}', { id: r.charging_session.id })}
              <ArrowUpRight className="rtl:-scale-x-100 size-4" />
            </Link>
          ) : (
            r.status === 'confirmed' && (
              <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-xs text-muted">
                {t(
                  'When the driver starts charging on {charger}, this booking is completed automatically. If they don’t arrive within 15 minutes of {time}, it becomes a no-show.',
                  { charger: r.charger?.code, time: time(r.start_time) },
                )}
              </p>
            )
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!action}
        onClose={() => setAction(null)}
        onConfirm={() => mutate.mutate(action)}
        loading={mutate.isPending}
        icon={action ? ACTIONS[action].icon : Ban}
        tone={action ? ACTIONS[action].tone : 'danger'}
        title={action ? t(ACTIONS[action].title) : ''}
        description={action ? t(ACTIONS[action].description) : ''}
        confirmLabel={action ? t(ACTIONS[action].confirm) : ''}
      />
    </Sheet>
  )
}

function Item({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-muted">
        <Icon className="size-4" />
      </span>
      <dt className="w-20 shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 truncate font-medium text-fg">{value || '—'}</dd>
    </div>
  )
}
