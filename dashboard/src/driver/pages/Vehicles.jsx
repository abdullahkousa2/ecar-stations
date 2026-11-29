import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { BatteryFull, Car, Plus, Star, Trash2 } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Badge } from '../../components/ui/Badge'
import { Input } from '../../components/ui/Input'
import { Select, Switch } from '../../components/ui/Field'
import { Dialog } from '../../components/ui/Overlay'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { useApiMutation } from '../../lib/mutations'
import { cn } from '../../lib/cn'
import { ddelete, dget, dpost, rows } from '../driverApi'
import { useVehicles } from '../queries'

// The approved vehicle dataset (same list the demo data uses), so a car can be added in one click.
const presets = [
  ['Tesla', 'Model 3', 2025, 75, 11, 250, ['Type 2', 'CCS2']],
  ['Tesla', 'Model Y', 2025, 75, 11, 250, ['Type 2', 'CCS2']],
  ['Volkswagen', 'ID.4', 2025, 77, 11, 135, ['Type 2', 'CCS2']],
  ['Hyundai', 'Ioniq 5', 2025, 84, 11, 235, ['Type 2', 'CCS2']],
  ['Kia', 'EV6', 2025, 84, 11, 240, ['Type 2', 'CCS2']],
  ['BMW', 'i4', 2025, 84, 11, 205, ['Type 2', 'CCS2']],
  ['Nissan', 'Leaf', 2024, 40, 6.6, 46, ['Type 2', 'CHAdeMO']],
  ['Mitsubishi', 'Outlander PHEV', 2024, 20, 3.7, 22, ['Type 2', 'CHAdeMO']],
]

export default function Vehicles() {
  const { data, isLoading, error, refetch } = useVehicles()
  const [adding, setAdding] = useState(false)
  const [removing, setRemoving] = useState(null)

  const remove = useApiMutation({
    mutationFn: () => ddelete(`/vehicles/${removing.id}`),
    invalidate: [['driver']],
    success: 'Car removed',
    onSuccess: () => setRemoving(null),
  })

  return (
    <div>
      <PageHeader
        eyebrow="Garage"
        title="My cars"
        description="The connectors and battery of your car decide which chargers you can use and how fast it charges."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" /> Add a car
          </Button>
        }
      />

      {error && !data ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : !data?.length ? (
        <Card>
          <EmptyState icon={Car} title="No car yet" description="Add your car to start charging." action={<Button onClick={() => setAdding(true)}>Add a car</Button>} />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((v) => (
            <Card key={v.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-display text-lg font-semibold text-fg">
                    {v.manufacturer} {v.model}
                  </div>
                  <div className="text-sm text-muted">{v.year}</div>
                </div>
                {v.is_default && (
                  <Badge tone="volt">
                    <Star className="size-3" /> Default
                  </Badge>
                )}
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <Spec icon={BatteryFull} label="Battery" value={`${Number(v.battery_capacity_kwh)} kWh`} />
                <Spec label="AC max" value={`${Number(v.ac_max_power_kw)} kW`} />
                <Spec label="DC max" value={`${Number(v.dc_max_power_kw)} kW`} />
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {v.connectors?.map((c) => (
                    <Badge key={c.id}>{c.name}</Badge>
                  ))}
                </div>
                <Button size="sm" variant="ghost" onClick={() => setRemoving(v)} aria-label="Remove car">
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <AddVehicle open={adding} onClose={() => setAdding(false)} />
      <ConfirmDialog
        open={!!removing}
        onClose={() => setRemoving(null)}
        onConfirm={() => remove.mutate()}
        loading={remove.isPending}
        title={`Remove ${removing?.manufacturer ?? ''} ${removing?.model ?? ''}?`}
        description="This car will no longer be available for charging or reservations."
        confirmLabel="Remove car"
      />
    </div>
  )
}

const Spec = ({ icon: Icon, label, value }) => (
  <div>
    <div className="flex items-center gap-1 text-[11px] font-semibold tracking-wide text-faint uppercase">
      {Icon && <Icon className="size-3" />} {label}
    </div>
    <div className="font-display font-semibold text-fg">{value}</div>
  </div>
)

const blank = { manufacturer: '', model: '', year: 2025, battery_capacity_kwh: '', ac_max_power_kw: '', dc_max_power_kw: '', is_default: false }

function AddVehicle({ open, onClose }) {
  const { data: connectors } = useQuery({
    queryKey: ['driver', 'connectors'],
    queryFn: () => dget('/connectors').then((d) => rows(d.connectors)),
    enabled: open,
  })
  const [form, setForm] = useState(blank)
  const [picked, setPicked] = useState([])
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const applyPreset = (index) => {
    if (index === '') return
    const [manufacturer, model, year, battery, ac, dc, plugs] = presets[Number(index)]
    setForm((f) => ({ ...f, manufacturer, model, year, battery_capacity_kwh: battery, ac_max_power_kw: ac, dc_max_power_kw: dc }))
    setPicked((connectors ?? []).filter((c) => plugs.includes(c.name)).map((c) => c.id))
  }

  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const add = useApiMutation({
    mutationFn: () => dpost('/vehicles', { ...form, connector_ids: picked }),
    invalidate: [['driver', 'vehicles']],
    success: 'Car added',
    onSuccess: () => {
      setForm(blank)
      setPicked([])
      onClose()
    },
  })

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={Car}
      title="Add a car"
      className="max-w-lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => add.mutate()} loading={add.isPending} disabled={!form.manufacturer || !form.model || !picked.length}>
            Add car
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select label="Quick fill" defaultValue="" onChange={(e) => applyPreset(e.target.value)}>
          <option value="">Choose a common model (optional)</option>
          {presets.map((p, i) => (
            <option key={p[1]} value={i}>
              {p[0]} {p[1]}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Make" value={form.manufacturer} onChange={set('manufacturer')} error={add.errors.manufacturer} />
          <Input label="Model" value={form.model} onChange={set('model')} error={add.errors.model} />
          <Input label="Year" type="number" value={form.year} onChange={set('year')} error={add.errors.year} />
          <Input label="Battery (kWh)" type="number" value={form.battery_capacity_kwh} onChange={set('battery_capacity_kwh')} error={add.errors.battery_capacity_kwh} />
          <Input label="AC max (kW)" type="number" value={form.ac_max_power_kw} onChange={set('ac_max_power_kw')} error={add.errors.ac_max_power_kw} />
          <Input label="DC max (kW)" type="number" value={form.dc_max_power_kw} onChange={set('dc_max_power_kw')} error={add.errors.dc_max_power_kw} />
        </div>
        <div>
          <div className="mb-1.5 text-[13px] font-semibold text-fg">Connectors your car supports</div>
          <div className="flex flex-wrap gap-2">
            {(connectors ?? []).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle(c.id)}
                className={cn(
                  'rounded-xl border px-3 py-1.5 text-sm font-semibold transition-colors',
                  picked.includes(c.id) ? 'border-volt bg-volt-soft text-fg' : 'border-line bg-surface-2/60 text-muted hover:text-fg',
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
          {add.errors.connector_ids && <p className="mt-1 text-xs text-bad">{add.errors.connector_ids}</p>}
        </div>
        <Switch checked={form.is_default} onChange={(v) => setForm((f) => ({ ...f, is_default: v }))} label="Make this my default car" />
      </div>
    </Dialog>
  )
}
