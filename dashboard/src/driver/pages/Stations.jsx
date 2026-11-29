import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { BatteryCharging, CalendarPlus, Clock, ExternalLink, MapPin, MapPinned, PlugZap, Search, Star, Zap } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge, StatusBadge } from '../../components/ui/Badge'
import { Input } from '../../components/ui/Input'
import { Select, Segmented } from '../../components/ui/Field'
import { Dialog, Sheet } from '../../components/ui/Overlay'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { useDebounced } from '../../lib/hooks'
import { useApiMutation } from '../../lib/mutations'
import { duration, money } from '../../lib/format'
import { dget, dpost, rows } from '../driverApi'
import { estimate, useVehicles, vehicleFits } from '../queries'

export default function Stations() {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('name')
  const [current, setCurrent] = useState('')
  const [openId, setOpenId] = useState(null)
  const q = useDebounced(search, 300)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['driver', 'stations', { q, sort, current }],
    queryFn: () => dget('/stations', { search: q || undefined, sort, current: current || undefined }).then((d) => rows(d.stations)),
    refetchInterval: 15_000,
  })

  return (
    <div>
      <PageHeader eyebrow="Find a charger" title="Stations" description="Pick a station, choose a free charger, and start charging or book a time slot." />

      <div className="mb-5 grid gap-3 md:grid-cols-[1fr_auto_auto]">
        <Input icon={Search} placeholder="Search by station name" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Segmented
          value={current}
          onChange={setCurrent}
          layoutId="driver-current"
          options={[
            { value: '', label: 'All' },
            { value: 'AC', label: 'AC' },
            { value: 'DC', label: 'DC fast' },
          ]}
        />
        <Select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort stations">
          <option value="name">Sort: name</option>
          <option value="availability">Sort: most available</option>
          <option value="rating">Sort: best rated</option>
          <option value="price">Sort: cheapest</option>
        </Select>
      </div>

      {error && !data ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-52 rounded-2xl" />
        </div>
      ) : !data?.length ? (
        <Card>
          <EmptyState icon={MapPinned} title="No stations found" description="Try another search or clear the filters." />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((s, i) => (
            <motion.div key={s.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <StationCard station={s} onOpen={() => setOpenId(s.id)} />
            </motion.div>
          ))}
        </div>
      )}

      <StationSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}

function StationCard({ station: s, onOpen }) {
  const free = Number(s.available_chargers_count ?? 0)
  const total = Number(s.chargers_count ?? 0)
  const rating = s.reviews_avg_rating ? Number(s.reviews_avg_rating).toFixed(1) : null
  return (
    <Card interactive className="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold tracking-tight text-fg">{s.name}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="size-3.5 shrink-0" /> {s.address}, {s.city}
          </p>
        </div>
        <Badge tone={free > 0 ? 'ok' : 'warn'} dot>
          {free}/{total} free
        </Badge>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
        {s.working_hours && (
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" /> {s.working_hours}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <Star className="size-3.5" /> {rating ?? 'No reviews yet'}
          {rating && <span className="text-faint">({s.reviews_count})</span>}
        </span>
        {s.min_price_per_kwh != null && (
          <span className="inline-flex items-center gap-1.5">
            <Zap className="size-3.5" /> from {money(s.min_price_per_kwh)}/kWh
          </span>
        )}
      </div>

      {!!s.facilities?.length && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {s.facilities.map((f) => (
            <span key={f} className="rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-xs text-muted">
              {f}
            </span>
          ))}
        </div>
      )}

      <div className="mt-auto pt-5">
        <Button className="w-full" variant="secondary" onClick={onOpen}>
          <PlugZap className="size-4" /> View chargers
        </Button>
      </div>
    </Card>
  )
}

/* ------------------------------------------------------------------ station detail */

function StationSheet({ id, onClose }) {
  const [start, setStart] = useState(null) // charger the driver wants to charge on
  const [reserve, setReserve] = useState(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['driver', 'station', id],
    queryFn: () => dget(`/stations/${id}`),
    enabled: !!id,
    refetchInterval: 8_000,
  })

  const station = data?.station
  const prices = useMemo(() => Object.fromEntries((data?.pricing ?? []).map((p) => [p.current, p.price_per_kwh])), [data])

  return (
    <>
      <Sheet open={!!id} onClose={onClose} title={station?.name ?? 'Station'} description={station ? `${station.address}, ${station.city}` : undefined} width={560}>
        {error && !data ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : isLoading || !station ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
          </div>
        ) : (
          <div className="space-y-5">
            {station.description && <p className="text-sm leading-relaxed text-muted">{station.description}</p>}
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
              <span>
                <b className="text-fg">{prices.AC ? money(prices.AC) : '-'}</b>/kWh AC
              </span>
              <span>
                <b className="text-fg">{prices.DC ? money(prices.DC) : '-'}</b>/kWh DC
              </span>
              {station.maps_url && (
                <a href={station.maps_url} target="_blank" rel="noreferrer" className="ms-auto inline-flex items-center gap-1 font-semibold text-fg hover:text-volt-strong dark:hover:text-volt">
                  Open in maps <ExternalLink className="size-3.5" />
                </a>
              )}
            </div>

            <div className="space-y-3">
              {(station.chargers ?? [])
                .slice()
                .sort((a, b) => Number(a.power_kw) - Number(b.power_kw))
                .map((c) => (
                  <div key={c.id} className="rounded-2xl border border-line bg-surface-2/60 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-display text-[15px] font-semibold text-fg">{c.code}</div>
                        <div className="mt-0.5 text-[13px] text-muted">
                          {c.connector?.name} · {c.charging_type?.current} · {Number(c.power_kw)} kW
                        </div>
                      </div>
                      <StatusBadge status={c.status} />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" disabled={c.status !== 'available'} onClick={() => setStart(c)}>
                        <BatteryCharging className="size-3.5" /> Start charging
                      </Button>
                      <Button size="sm" variant="secondary" disabled={['maintenance', 'out_of_service'].includes(c.status)} onClick={() => setReserve(c)}>
                        <CalendarPlus className="size-3.5" /> Reserve
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </Sheet>

      <StartDialog charger={start} price={start ? prices[start.charging_type?.current] : 0} onClose={() => setStart(null)} onStarted={onClose} />
      <ReserveDialog charger={reserve} station={station} onClose={() => setReserve(null)} onDone={onClose} />
    </>
  )
}

/* ------------------------------------------------------------------ start charging */

function VehiclePicker({ charger, value, onChange, vehicles }) {
  if (!vehicles?.length)
    return <p className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">You have no car yet. Add one in “My cars” first.</p>
  return (
    <Select label="Your car" value={value} onChange={(e) => onChange(e.target.value)}>
      {vehicles.map((v) => (
        <option key={v.id} value={v.id}>
          {v.manufacturer} {v.model} {charger && !vehicleFits(v, charger) ? '(plug does not fit)' : ''}
        </option>
      ))}
    </Select>
  )
}

function StartDialog({ charger, price, onClose, onStarted }) {
  const navigate = useNavigate()
  const { data: vehicles } = useVehicles()
  const [vehicleId, setVehicleId] = useState('')
  const [startSoc, setStartSoc] = useState(20)
  const [targetSoc, setTargetSoc] = useState(80)

  const vehicle = useMemo(() => {
    if (!vehicles?.length) return null
    return vehicles.find((v) => String(v.id) === String(vehicleId)) ?? vehicles.find((v) => vehicleFits(v, charger)) ?? vehicles[0]
  }, [vehicles, vehicleId, charger])

  const est = estimate({ vehicle, charger, startSoc, targetSoc, price })
  const fits = vehicle && vehicleFits(vehicle, charger)

  const start = useApiMutation({
    mutationFn: () =>
      dpost('/charging-sessions', { vehicle_id: vehicle.id, charger_id: charger.id, start_soc: Number(startSoc), target_soc: Number(targetSoc) }),
    invalidate: [['driver']],
    success: 'Charging started',
    onSuccess: () => {
      onClose()
      onStarted?.()
      navigate('/driver/charging')
    },
  })

  return (
    <Dialog
      open={!!charger}
      onClose={onClose}
      icon={BatteryCharging}
      title={`Charge on ${charger?.code ?? ''}`}
      description="Charging stops by itself when your car reaches the target percentage."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => start.mutate()} loading={start.isPending} disabled={!vehicle || !fits || !est}>
            Start charging
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <VehiclePicker charger={charger} value={vehicle?.id ?? ''} onChange={setVehicleId} vehicles={vehicles} />
        {vehicle && !fits && <p className="text-sm text-bad">This car cannot plug into a {charger?.connector?.name} connector.</p>}
        <div className="grid grid-cols-2 gap-3">
          <Input label="Battery now (%)" type="number" min={0} max={99} value={startSoc} onChange={(e) => setStartSoc(e.target.value)} error={start.errors.start_soc} />
          <Input label="Charge up to (%)" type="number" min={1} max={100} value={targetSoc} onChange={(e) => setTargetSoc(e.target.value)} error={start.errors.target_soc} />
        </div>

        {est && fits && (
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-surface-2/60 p-3 text-sm">
            <Stat label="Charging power" value={`${est.power} kW`} />
            <Stat label="Energy needed" value={`${est.energy.toFixed(2)} kWh`} />
            <Stat label="Estimated time" value={duration(est.minutes)} />
            <Stat label="Estimated cost" value={money(est.cost)} />
          </div>
        )}
      </div>
    </Dialog>
  )
}

const Stat = ({ label, value }) => (
  <div>
    <div className="text-[11px] font-semibold tracking-wide text-faint uppercase">{label}</div>
    <div className="font-display font-semibold text-fg">{value}</div>
  </div>
)

/* ------------------------------------------------------------------ reserve */

const today = () => new Date().toISOString().slice(0, 10)

function ReserveDialog({ charger, station, onClose, onDone }) {
  const navigate = useNavigate()
  const { data: vehicles } = useVehicles()
  const [vehicleId, setVehicleId] = useState('')
  const [date, setDate] = useState(today())
  const [time, setTime] = useState('18:00')
  const [minutes, setMinutes] = useState(60)

  const vehicle = useMemo(() => {
    if (!vehicles?.length) return null
    return vehicles.find((v) => String(v.id) === String(vehicleId)) ?? vehicles.find((v) => vehicleFits(v, charger)) ?? vehicles[0]
  }, [vehicles, vehicleId, charger])

  const reserve = useApiMutation({
    mutationFn: () =>
      dpost('/reservations', {
        vehicle_id: vehicle.id,
        station_id: station.id,
        charger_id: charger.id,
        date,
        start_time: time,
        duration_minutes: Number(minutes),
      }),
    invalidate: [['driver']],
    success: 'Reservation confirmed',
    onSuccess: () => {
      onClose()
      onDone?.()
      navigate('/driver/reservations')
    },
  })

  return (
    <Dialog
      open={!!charger}
      onClose={onClose}
      icon={CalendarPlus}
      title={`Reserve ${charger?.code ?? ''}`}
      description="The charger is held for you. If you are more than 15 minutes late the reservation expires."
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => reserve.mutate()} loading={reserve.isPending} disabled={!vehicle || !vehicleFits(vehicle, charger)}>
            Confirm reservation
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <VehiclePicker charger={charger} value={vehicle?.id ?? ''} onChange={setVehicleId} vehicles={vehicles} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Date" type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} error={reserve.errors.date} />
          <Input label="Start time" type="time" value={time} onChange={(e) => setTime(e.target.value)} error={reserve.errors.start_time} />
        </div>
        <Select label="Duration" value={minutes} onChange={(e) => setMinutes(e.target.value)}>
          {[30, 60, 90, 120, 180, 240].map((m) => (
            <option key={m} value={m}>
              {duration(m)}
            </option>
          ))}
        </Select>
      </div>
    </Dialog>
  )
}
