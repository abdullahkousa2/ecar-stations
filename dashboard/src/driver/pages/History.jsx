import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, CircleDollarSign, History as HistoryIcon, Star } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { dateTime, duration, kwh, money } from '../../lib/format'
import { dget } from '../driverApi'
import { PayDialog, ReviewDialog } from '../PaymentParts'

export function Pager({ page, last, onPage }) {
  if (!last || last <= 1) return null
  return (
    <div className="mt-4 flex items-center justify-end gap-2 text-sm text-muted">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        <ChevronLeft className="size-4 rtl:-scale-x-100" /> Previous
      </Button>
      <span>
        Page {page} of {last}
      </span>
      <Button variant="secondary" size="sm" disabled={page >= last} onClick={() => onPage(page + 1)}>
        Next <ChevronRight className="size-4 rtl:-scale-x-100" />
      </Button>
    </div>
  )
}

const payTone = { paid: 'ok', pending: 'warn', failed: 'bad', refunded: 'info' }

export default function History() {
  const [page, setPage] = useState(1)
  const [paying, setPaying] = useState(null)
  const [reviewing, setReviewing] = useState(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['driver', 'history', page],
    queryFn: () => dget('/charging-sessions', { page }).then((d) => d.charging_sessions),
    placeholderData: (prev) => prev,
  })
  const list = data?.data ?? []

  return (
    <div>
      <PageHeader eyebrow="Your charging" title="History" description="Every session you have charged, with its cost and payment status." />

      {error && !data ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-72 rounded-2xl" />
      ) : !list.length ? (
        <Card>
          <EmptyState icon={HistoryIcon} title="No sessions yet" description="Your finished charging sessions will show up here." />
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((s) => {
            const done = s.status === 'completed'
            const settled = ['paid', 'refunded'].includes(s.payment_status)
            const cashPending = !settled && s.payments?.some((p) => p.method === 'cash' && p.status === 'pending')
            return (
              <Card key={s.id} spotlight={false} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                  <div className="min-w-[180px] flex-1">
                    <div className="font-display text-[15px] font-semibold text-fg">{s.station?.name}</div>
                    <div className="mt-0.5 text-[13px] text-muted">
                      {s.vehicle?.manufacturer} {s.vehicle?.model} · {s.charger?.code}
                    </div>
                    <div className="mt-0.5 text-xs text-faint">{dateTime(s.start_time)}</div>
                  </div>
                  <div className="text-sm text-muted">
                    <div>{kwh(s.energy_consumed_kwh)}</div>
                    <div>{duration(s.duration_minutes)}</div>
                  </div>
                  <div className="text-end">
                    <div className="font-display text-lg font-semibold text-fg">{money(s.total_cost)}</div>
                    <div className="mt-1 flex items-center justify-end gap-1.5">
                      <StatusBadge status={s.status} />
                      {done && (
                        <Badge tone={payTone[s.payment_status] ?? 'neutral'}>{cashPending ? 'cash, waiting for staff' : (s.payment_status ?? 'pending')}</Badge>
                      )}
                    </div>
                  </div>
                  {done && (
                    <div className="flex gap-2">
                      {!settled && !cashPending && (
                        <Button size="sm" onClick={() => setPaying(s)}>
                          <CircleDollarSign className="size-3.5" /> Pay
                        </Button>
                      )}
                      <Button size="sm" variant="secondary" onClick={() => setReviewing(s)}>
                        <Star className="size-3.5" /> Rate
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Pager page={page} last={data?.last_page} onPage={setPage} />
      <PayDialog session={paying} onClose={() => setPaying(null)} />
      <ReviewDialog session={reviewing} onClose={() => setReviewing(null)} />
    </div>
  )
}
