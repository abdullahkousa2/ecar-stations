import { useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { CalendarClock, X } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button, buttonClass } from '../../components/ui/Button'
import { StatusBadge } from '../../components/ui/Badge'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { useApiMutation } from '../../lib/mutations'
import { dateTime, time } from '../../lib/format'
import { ddelete, dget } from '../driverApi'
import { Pager } from './History'

export default function Reservations() {
  const [page, setPage] = useState(1)
  const [cancelling, setCancelling] = useState(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['driver', 'reservations', page],
    queryFn: () => dget('/reservations', { page }).then((d) => d.reservations),
    placeholderData: (prev) => prev,
    refetchInterval: 30_000,
  })
  const list = data?.data ?? []

  const cancel = useApiMutation({
    mutationFn: () => ddelete(`/reservations/${cancelling.id}`),
    invalidate: [['driver']],
    success: 'Reservation cancelled',
    onSuccess: () => setCancelling(null),
  })

  return (
    <div>
      <PageHeader
        eyebrow="Book ahead"
        title="Reservations"
        description="A booked charger is held for you. You can cancel until it starts."
        actions={
          <Link to="/driver" className={buttonClass({ variant: 'secondary' })}>
            Book a charger
          </Link>
        }
      />

      {error && !data ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-60 rounded-2xl" />
      ) : !list.length ? (
        <Card>
          <EmptyState icon={CalendarClock} title="No reservations" description="Open a station and press Reserve on a charger." />
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((r) => (
            <Card key={r.id} spotlight={false} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="min-w-[200px] flex-1">
                  <div className="font-display text-[15px] font-semibold text-fg">{r.station?.name}</div>
                  <div className="mt-0.5 text-[13px] text-muted">
                    Charger {r.charger?.code} · {r.vehicle?.manufacturer} {r.vehicle?.model}
                  </div>
                </div>
                <div className="text-sm text-muted">
                  <div className="font-semibold text-fg">{dateTime(r.start_time)}</div>
                  <div>until {time(r.end_time)}</div>
                </div>
                <StatusBadge status={r.status} />
                {['pending', 'confirmed'].includes(r.status) && (
                  <Button size="sm" variant="secondary" onClick={() => setCancelling(r)}>
                    <X className="size-3.5" /> Cancel
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Pager page={page} last={data?.last_page} onPage={setPage} />

      <ConfirmDialog
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        onConfirm={() => cancel.mutate()}
        loading={cancel.isPending}
        title="Cancel this reservation?"
        description="The charger will be released for other drivers."
        confirmLabel="Cancel reservation"
      />
    </div>
  )
}
