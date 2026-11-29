import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { Car, Gauge, Pencil, Plus, Plug, PlugZap, Power, Trash2 } from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Segmented } from '../../components/ui/Field'
import { Menu } from '../../components/ui/Menu'
import { Sheet } from '../../components/ui/Overlay'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Skeleton } from '../../components/ui/Skeleton'
import { ErrorState } from '../../components/ErrorState'
import { ConnectorGlyph } from '../../components/ConnectorGlyph'
import { Tilt } from '../../motion/interactive'
import { useConnectors } from '../chargers/queries'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { photos } from '../../lib/photos'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
const INVALIDATE = [['connectors'], ['chargers']]

export default function ConnectorsPage() {
  const t = useT()
  const { can } = useAuth()
  const connectors = useConnectors()
  const [editing, setEditing] = useState(null) // connector | 'new' | null
  const [deleting, setDeleting] = useState(null)

  const toggle = useApiMutation({
    mutationFn: (c) => unwrap(api.patch(`/admin/connectors/${c.id}`, { status: c.status === 'active' ? 'inactive' : 'active' })),
    invalidate: INVALIDATE,
    success: (res) =>
      res.connector.status === 'active'
        ? t('{name} is now active', { name: res.connector.name })
        : t('{name} is now inactive', { name: res.connector.name }),
  })
  const remove = useApiMutation({
    mutationFn: (c) => unwrap(api.delete(`/admin/connectors/${c.id}`)),
    invalidate: INVALIDATE,
    success: t('Connector deleted'),
    onSuccess: () => setDeleting(null),
  })

  const list = connectors.data ?? []

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.chargers}
        position="45% 50%"
        eyebrow={t('Catalog')}
        title={t('Connector types')}
        description={t('The plug standards the network supports. A charger and a vehicle must share one to charge.')}
        stats={
          <>
            <HeroChip icon={Plug} value={list.length} label={t('types')} />
            <HeroChip icon={PlugZap} value={list.reduce((n, c) => n + (c.chargers_count ?? 0), 0)} label={t('chargers use them')} />
            <HeroChip icon={Car} value={list.reduce((n, c) => n + (c.vehicles_count ?? 0), 0)} label={t('vehicle models')} />
          </>
        }
        actions={
          can('chargers.create') && (
            <Button onClick={() => setEditing('new')}>
              <Plus className="size-4" /> {t('Add connector')}
            </Button>
          )
        }
      />

      {connectors.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[300px] rounded-2xl" />
          ))}
        </div>
      ) : connectors.isError ? (
        <Card>
          <ErrorState error={connectors.error} onRetry={() => connectors.refetch()} retrying={connectors.isFetching} />
        </Card>
      ) : (
        <motion.div
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.08 } } }}
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {list.map((c) => (
            <ConnectorCard
              key={c.id}
              connector={c}
              onEdit={() => setEditing(c)}
              onToggle={() => toggle.mutate(c)}
              onDelete={() => setDeleting(c)}
            />
          ))}
        </motion.div>
      )}

      <ConnectorForm open={!!editing} connector={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.mutate(deleting)}
        loading={remove.isPending}
        icon={Trash2}
        title={deleting?.name ? t('Delete {name}?', { name: deleting.name }) : t('Delete connector?')}
        description={t('A connector used by chargers or vehicles can’t be deleted — make it inactive instead so no new chargers use it.')}
        confirmLabel={t('Delete connector')}
      />
    </div>
  )
}

function ConnectorCard({ connector: c, onEdit, onToggle, onDelete }) {
  const t = useT()
  const { can } = useAuth()
  const [hover, setHover] = useState(false)
  const dc = c.charging_current === 'DC'
  const active = c.status === 'active'

  return (
    <motion.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease } } }}>
      <Tilt max={6} className="h-full rounded-2xl">
        <Card
          onHoverStart={() => setHover(true)}
          onHoverEnd={() => setHover(false)}
          className={cn('relative h-full overflow-hidden p-5', !active && 'opacity-70')}
        >
          <div
            className={cn(
              'pointer-events-none absolute -top-24 -end-20 size-56 rounded-full blur-3xl transition-opacity duration-500',
              dc ? 'bg-surge/20' : 'bg-volt/20',
              hover ? 'opacity-100' : 'opacity-40',
            )}
          />
          <div className="relative flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-display text-xl font-semibold tracking-tight text-fg">{c.name}</h3>
                <span
                  className={cn(
                    'rounded-md px-1.5 py-0.5 text-[11px] font-bold',
                    dc ? 'bg-surge-soft text-surge' : 'bg-volt-soft text-volt-strong dark:text-volt',
                  )}
                >
                  {c.charging_current}
                </span>
              </div>
              <Badge tone={active ? 'ok' : 'neutral'} dot className="mt-2">
                {active ? t('Active') : t('Inactive')}
              </Badge>
            </div>
            <Menu
              label={t('Actions for {name}', { name: c.name })}
              items={[
                { label: t('Edit connector'), icon: Pencil, onClick: onEdit, hidden: !can('chargers.update') },
                { label: active ? t('Make inactive') : t('Make active'), icon: Power, onClick: onToggle, hidden: !can('chargers.update') },
                { label: t('Delete connector'), icon: Trash2, tone: 'danger', onClick: onDelete, hidden: !can('chargers.delete') },
              ]}
            />
          </div>

          <div className="relative my-6 grid place-items-center">
            <motion.div animate={{ y: hover ? -4 : 0, scale: hover ? 1.05 : 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }}>
              <ConnectorGlyph name={c.name} size={112} animate={hover} className="text-muted" />
            </motion.div>
          </div>

          <div className="relative grid grid-cols-3 gap-2 text-center">
            <Stat icon={Gauge} label={t('Max power')} value={`${Number(c.max_power_kw)} kW`} />
            <Stat icon={PlugZap} label={t('Chargers')} value={c.chargers_count ?? 0} />
            <Stat icon={Car} label={t('Vehicles')} value={c.vehicles_count ?? 0} />
          </div>
        </Card>
      </Tilt>
    </motion.div>
  )
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl bg-surface-2 px-2 py-2.5">
      <Icon className="mx-auto size-4 text-muted" />
      <div className="mt-1 font-display text-base font-semibold text-fg">{value}</div>
      <div className="text-[11px] text-muted">{label}</div>
    </div>
  )
}

function ConnectorForm({ open, connector, onClose }) {
  const t = useT()
  const editing = !!connector
  const [form, setForm] = useState({ name: '', charging_current: 'AC', max_power_kw: '', status: 'active' })
  useEffect(() => {
    if (!open) return
    setForm(
      connector
        ? { name: connector.name, charging_current: connector.charging_current, max_power_kw: Number(connector.max_power_kw), status: connector.status }
        : { name: '', charging_current: 'AC', max_power_kw: '', status: 'active' },
    )
  }, [open, connector])

  const save = useApiMutation({
    mutationFn: (payload) =>
      editing ? unwrap(api.patch(`/admin/connectors/${connector.id}`, payload)) : unwrap(api.post('/admin/connectors', payload)),
    invalidate: INVALIDATE,
    success: (res) => (editing ? t('{name} saved', { name: res.connector.name }) : t('{name} added', { name: res.connector.name })),
    onSuccess: onClose,
  })
  const e = save.errors
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? t('Edit {name}', { name: connector.name }) : t('Add a connector type')}
      description={t('Only add standards your chargers physically support.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="connector-form" loading={save.isPending}>
            {editing ? t('Save changes') : t('Add connector')}
          </Button>
        </>
      }
    >
      <form
        id="connector-form"
        noValidate
        className="space-y-5"
        onSubmit={(ev) => {
          ev.preventDefault()
          save.mutate({ ...form, max_power_kw: form.max_power_kw === '' ? undefined : Number(form.max_power_kw) })
        }}
      >
        <div className="grid place-items-center rounded-2xl border border-line bg-surface-2 py-6 text-muted">
          <ConnectorGlyph name={form.name} size={84} animate />
        </div>
        <Input
          label={t('Name')}
          value={form.name}
          onChange={(ev) => set('name', ev.target.value)}
          error={e.name}
          placeholder={t('e.g. CCS2')}
          data-autofocus
        />
        <Segmented
          label={t('Current')}
          value={form.charging_current}
          onChange={(v) => set('charging_current', v)}
          error={e.charging_current}
          options={[
            { value: 'AC', label: t('AC — alternating') },
            { value: 'DC', label: t('DC — direct (fast)') },
          ]}
        />
        <Input
          label={t('Maximum power (kW)')}
          icon={Gauge}
          type="number"
          min="1"
          max="400"
          value={form.max_power_kw}
          onChange={(ev) => set('max_power_kw', ev.target.value)}
          error={e.max_power_kw}
        />
        <Segmented
          label={t('Status')}
          value={form.status}
          onChange={(v) => set('status', v)}
          error={e.status}
          options={[
            { value: 'active', label: t('Active') },
            { value: 'inactive', label: t('Inactive') },
          ]}
        />
      </form>
    </Sheet>
  )
}
