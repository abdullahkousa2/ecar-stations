import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { BatteryCharging, CheckCircle2, CircleDollarSign, Gauge, MapPin, Square, Star, Timer, Zap } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button, buttonClass } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/EmptyState'
import { SocRing } from '../../components/SocRing'
import { useNow } from '../../lib/hooks'
import { useApiMutation } from '../../lib/mutations'
import { clock, duration, kwh, money } from '../../lib/format'
import { dget, dpost } from '../driverApi'
import { useActiveSession } from '../queries'
import { PayDialog, ReviewDialog } from '../PaymentParts'

const LAST_KEY = 'ecar-driver-last-session'
const readLast = () => {
  try {
    return sessionStorage.getItem(LAST_KEY)
  } catch {
    return null
  }
}
const writeLast = (id) => {
  try {
    id ? sessionStorage.setItem(LAST_KEY, String(id)) : sessionStorage.removeItem(LAST_KEY)
  } catch {
    /* ignore */
  }
}

export default function Charging() {
  const { data: active, isLoading } = useActiveSession(3000)
  const [lastId, setLastId] = useState(readLast)

  // Remember the running session so, once it auto-stops, the driver lands on its summary and can pay.
  useEffect(() => {
    if (active?.id) {
      writeLast(active.id)
      setLastId(String(active.id))
    }
  }, [active?.id])

  const dismiss = () => {
    writeLast(null)
    setLastId(null)
  }

  return (
    <div>
      <PageHeader eyebrow="Live" title="Charging" description="Your session updates every few seconds. It stops by itself at your target percentage." />
      {isLoading ? (
        <Skeleton className="h-80 rounded-2xl" />
      ) : active ? (
        <ActiveView session={active} />
      ) : lastId ? (
        <FinishedView id={lastId} onDismiss={dismiss} />
      ) : (
        <Card>
          <EmptyState
            icon={BatteryCharging}
            title="No charging session right now"
            description="Pick a station and a free charger to start one."
            action={
              <Link to="/driver" className={buttonClass({})}>
                Find a charger
              </Link>
            }
          />
        </Card>
      )}
    </div>
  )
}

const Tile = ({ icon: Icon, label, value, sub }) => (
  <div className="rounded-2xl border border-line bg-surface-2/50 p-4">
    <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-faint uppercase">
      <Icon className="size-3.5" /> {label}
    </div>
    <div className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-fg">{value}</div>
    {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
  </div>
)

function ActiveView({ session: s }) {
  const [confirmStop, setConfirmStop] = useState(false)
  const now = useNow(1000)

  const soc = Number(s.current_soc)
  const target = Number(s.target_soc)
  const power = Number(s.charging_power_kw)
  const consumed = Number(s.energy_consumed_kwh)
  const required = (Number(s.vehicle?.battery_capacity_kwh) * (target - Number(s.start_soc))) / 100
  const remainingMin = power > 0 ? (Math.max(required - consumed, 0) / power) * 60 : 0
  const elapsed = (now - new Date(s.start_time).getTime()) / 1000

  const stop = useApiMutation({
    mutationFn: () => dpost(`/charging-sessions/${s.id}/stop`),
    invalidate: [['driver']],
    success: 'Charging stopped',
    onSuccess: () => setConfirmStop(false),
  })

  return (
    <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
      <Card className="flex flex-col items-center p-7">
        <Badge tone="volt" dot pulse>
          Charging now
        </Badge>
        <div className="my-6">
          <SocRing value={soc} target={target} size={220} stroke={14} charging label="Battery" />
        </div>
        <div className="text-center text-sm text-muted">
          Started at {Number(s.start_soc)}%, stops at <b className="text-fg">{target}%</b>
        </div>
        <div className="mt-1 text-center text-sm text-muted">
          {remainingMin > 0 ? `About ${duration(remainingMin)} left` : 'Finishing up'}
        </div>
        <Button variant="danger" className="mt-6 w-full" onClick={() => setConfirmStop(true)}>
          <Square className="size-4" /> Stop charging
        </Button>
      </Card>

      <div className="space-y-5">
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-display text-lg font-semibold text-fg">
                {s.vehicle?.manufacturer} {s.vehicle?.model}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                <MapPin className="size-3.5" /> {s.station?.name} · charger {s.charger?.code}
              </div>
            </div>
            <Badge>{money(s.price_per_kwh)}/kWh</Badge>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <Tile icon={Gauge} label="Power" value={`${power} kW`} sub="MIN(charger, car)" />
          <Tile icon={Zap} label="Energy" value={kwh(consumed)} sub={`of ${kwh(required)}`} />
          <Tile icon={CircleDollarSign} label="Cost so far" value={money(s.total_cost)} />
          <Tile icon={Timer} label="Elapsed" value={clock(elapsed)} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmStop}
        onClose={() => setConfirmStop(false)}
        onConfirm={() => stop.mutate()}
        loading={stop.isPending}
        title="Stop charging now?"
        description="You will only pay for the energy delivered so far."
        confirmLabel="Stop charging"
      />
    </div>
  )
}

function FinishedView({ id, onDismiss }) {
  const [paying, setPaying] = useState(false)
  const [reviewing, setReviewing] = useState(false)

  const { data: s, isLoading } = useQuery({
    queryKey: ['driver', 'session', id],
    queryFn: () => dget(`/charging-sessions/${id}`).then((d) => d.charging_session),
    refetchInterval: (q) => (q.state.data?.status === 'active' ? 3000 : false),
  })

  if (isLoading) return <Skeleton className="h-80 rounded-2xl" />
  if (!s || s.status !== 'completed') {
    return (
      <Card>
        <EmptyState icon={BatteryCharging} title="No charging session right now" description="Pick a station and a free charger to start one." />
      </Card>
    )
  }

  const paymentStatus = s.summary?.payment_status ?? 'pending'
  const settled = ['paid', 'refunded'].includes(paymentStatus)
  // Cash stays pending until station staff confirm they received it.
  const cashPending = !settled && s.payments?.some((p) => p.method === 'cash' && p.status === 'pending')

  return (
    <Card className="mx-auto max-w-2xl p-7">
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-ok-soft text-ok">
          <CheckCircle2 className="size-6" />
        </span>
        <div>
          <h3 className="font-display text-xl font-semibold text-fg">Charging complete</h3>
          <p className="text-sm text-muted">
            {s.station?.name} · charger {s.charger?.code}
          </p>
        </div>
        <Badge className="ms-auto" tone={settled ? 'ok' : 'warn'} dot>
          {settled ? 'Paid' : cashPending ? 'Cash, waiting for staff' : 'Payment due'}
        </Badge>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Tile icon={Gauge} label="Final battery" value={`${Math.round(Number(s.current_soc))}%`} />
        <Tile icon={Zap} label="Energy" value={kwh(s.energy_consumed_kwh)} />
        <Tile icon={Timer} label="Duration" value={duration(s.duration_minutes)} />
        <Tile icon={CircleDollarSign} label="Total" value={money(s.total_cost)} />
      </div>

      <p className="mt-5 rounded-xl border border-line bg-surface-2/60 px-4 py-3 text-sm text-muted">
        Please unplug and move your car within 15 minutes. Station staff release the charger once you have left.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {!settled && !cashPending && (
          <Button onClick={() => setPaying(true)}>
            <CircleDollarSign className="size-4" /> Pay {money(s.total_cost)}
          </Button>
        )}
        <Button variant="secondary" onClick={() => setReviewing(true)}>
          <Star className="size-4" /> Rate station
        </Button>
        <Button variant="ghost" className="ms-auto" onClick={onDismiss}>
          Done
        </Button>
      </div>

      <PayDialog session={paying ? s : null} onClose={() => setPaying(false)} />
      <ReviewDialog session={reviewing ? s : null} onClose={() => setReviewing(false)} />
    </Card>
  )
}
