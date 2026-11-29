import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import {
  BatteryCharging,
  CalendarClock,
  ChartColumnBig,
  Check,
  CreditCard,
  LifeBuoy,
  Lock,
  MapPinned,
  Plus,
  PlugZap,
  ShieldCheck,
  Tags,
  Trash2,
  Users,
} from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Sheet } from '../../components/ui/Overlay'
import { Skeleton } from '../../components/ui/Skeleton'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ErrorState } from '../../components/ErrorState'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { photos } from '../../lib/photos'
import { titleCase } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
const FIXED = ['super-admin', 'support-staff', 'station-manager', 'ev-user']
const ACTIONS = ['view', 'create', 'update', 'delete']
const RESOURCE = {
  users: { label: 'Users & staff', icon: Users },
  stations: { label: 'Stations & reviews', icon: MapPinned },
  chargers: { label: 'Chargers & connectors', icon: PlugZap },
  reservations: { label: 'Reservations', icon: CalendarClock },
  sessions: { label: 'Charging sessions', icon: BatteryCharging },
  pricing: { label: 'Pricing', icon: Tags },
  payments: { label: 'Payments & wallets', icon: CreditCard },
  tickets: { label: 'Support tickets', icon: LifeBuoy },
  roles: { label: 'Roles & access', icon: ShieldCheck },
  reports: { label: 'Reports & overview', icon: ChartColumnBig },
}

export default function RolesPage() {
  const t = useT()
  const { can } = useAuth()
  const [selectedId, setSelectedId] = useState(null)
  const [creating, setCreating] = useState(false)

  const roles = useQuery({ queryKey: ['roles'], queryFn: () => unwrap(api.get('/admin/roles')).then((d) => d.roles) })
  const permissions = useQuery({ queryKey: ['permissions'], queryFn: () => unwrap(api.get('/admin/permissions')).then((d) => d.permissions) })

  const list = (roles.data ?? []).filter((r) => r.name !== 'ev-user')
  const selected = list.find((r) => r.id === selectedId) ?? list[0]
  const totalPerms = Object.values(permissions.data ?? {}).flat().length

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.chargers}
        position="70% 45%"
        eyebrow={t('People')}
        title={t('Roles & access')}
        description={t('A role is a set of permissions. Every page and API action checks them — change a role here and everyone holding it is affected.')}
        stats={
          <>
            <HeroChip icon={ShieldCheck} value={list.length} label={t('staff roles')} />
            <HeroChip icon={Lock} value={totalPerms} label={t('permissions')} />
          </>
        }
        actions={
          can('roles.create') && (
            <Button onClick={() => setCreating(true)}>
              <Plus className="size-4" /> {t('New role')}
            </Button>
          )
        }
      />

      {roles.isLoading || permissions.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <Skeleton className="h-[420px] rounded-2xl" />
          <Skeleton className="h-[420px] rounded-2xl" />
        </div>
      ) : roles.isError || permissions.isError ? (
        <Card>
          <ErrorState error={roles.error ?? permissions.error} onRetry={() => (roles.refetch(), permissions.refetch())} />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className="space-y-2">
            {list.map((r, i) => {
              const active = r.id === selected?.id
              const permCount = r.permissions.length
              return (
                <motion.button
                  key={r.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.45, ease }}
                  onClick={() => setSelectedId(r.id)}
                  className={cn(
                    'relative w-full rounded-2xl border p-4 text-start transition-colors',
                    active ? 'border-volt/60 bg-surface shadow-glow' : 'border-line bg-surface hover:border-line-strong',
                  )}
                >
                  {active && (
                    <motion.span layoutId="role-active" className="absolute inset-y-3 start-0 w-[3px] rounded-full bg-volt" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                  )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-[15px] font-semibold text-fg">{t(titleCase(r.name))}</span>
                    {FIXED.includes(r.name) && <Lock className="size-3.5 text-muted" aria-label={t('Default role')} />}
                  </div>
                  <div className="mt-1 flex gap-3 text-xs text-muted">
                    <span>{r.users_count === 1 ? t('1 person') : t('{count} people', { count: r.users_count })}</span>
                    <span>
                      {r.name === 'super-admin'
                        ? t('All permissions')
                        : permCount === 1
                          ? t('1 permission')
                          : t('{count} permissions', { count: permCount })}
                    </span>
                  </div>
                  <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-3">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-surge to-volt rtl:bg-gradient-to-l"
                      initial={{ width: 0 }}
                      animate={{ width: `${r.name === 'super-admin' ? 100 : (permCount / Math.max(totalPerms, 1)) * 100}%` }}
                      transition={{ duration: 0.8, ease, delay: 0.2 + i * 0.05 }}
                    />
                  </div>
                </motion.button>
              )
            })}
          </div>

          <AnimatePresence mode="wait">
            {selected && (
              <motion.div key={selected.id} className="min-w-0" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease }}>
                <RoleEditor role={selected} groups={permissions.data} onDeleted={() => setSelectedId(null)} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      <CreateRoleSheet open={creating} onClose={() => setCreating(false)} groups={permissions.data ?? {}} onCreated={(r) => setSelectedId(r.id)} />
    </div>
  )
}

function RoleEditor({ role, groups, onDeleted }) {
  const t = useT()
  const { can } = useAuth()
  const locked = role.name === 'super-admin' || !can('roles.update')
  const original = useMemo(() => new Set(role.name === 'super-admin' ? Object.values(groups).flat() : role.permissions.map((p) => p.name)), [role, groups])
  const [granted, setGranted] = useState(original)
  const [name, setName] = useState(role.name)
  const [deleting, setDeleting] = useState(false)
  useEffect(() => {
    setGranted(original)
    setName(role.name)
  }, [original, role.name])

  const dirty = name !== role.name || granted.size !== original.size || [...granted].some((p) => !original.has(p))
  const fixed = FIXED.includes(role.name)
  const roleLabel = t(titleCase(role.name))
  const holders = role.users_count

  const save = useApiMutation({
    mutationFn: () =>
      unwrap(api.patch(`/admin/roles/${role.id}`, { ...(name !== role.name ? { name } : {}), permissions: [...granted] })),
    invalidate: [['roles'], ['admins']],
    success: t('{role} saved — changes apply on each person’s next page load', { role: t(titleCase(name)) }),
  })
  const remove = useApiMutation({
    mutationFn: () => unwrap(api.delete(`/admin/roles/${role.id}`)),
    invalidate: [['roles']],
    success: t('{role} deleted', { role: roleLabel }),
    onSuccess: () => {
      setDeleting(false)
      onDeleted()
    },
  })

  return (
    <Card spotlight={false} className="relative overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line p-5">
        <div className="min-w-0">
          <div className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">{fixed ? t('Default role') : t('Custom role')}</div>
          {fixed || locked ? (
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-fg">{roleLabel}</h2>
          ) : (
            <input
              value={name}
              onChange={(e) => setName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
              className="mt-1 w-full max-w-sm rounded-lg bg-transparent font-display text-2xl font-semibold tracking-tight text-fg outline-none focus:bg-surface-2"
              aria-label={t('Role name')}
            />
          )}
          {save.errors.name && <p className="mt-1 text-xs text-bad">{save.errors.name}</p>}
          <p className="mt-1 text-sm text-muted">
            {role.name === 'super-admin' ? (
              t('Always has every permission — it can’t be edited, so the dashboard can never lock everyone out.')
            ) : (
              <>
                {t('{granted} of {total} permissions', { granted: granted.size, total: Object.values(groups).flat().length })} ·{' '}
                {holders === 1 ? t('1 person has this role') : t('{count} people have this role', { count: holders })}
              </>
            )}
          </p>
        </div>
        {!fixed && can('roles.delete') && (
          <Button variant="ghost" size="sm" className="text-bad hover:bg-bad-soft hover:text-bad" onClick={() => setDeleting(true)}>
            <Trash2 className="size-4" /> {t('Delete role')}
          </Button>
        )}
      </div>

      <PermissionMatrix groups={groups} granted={granted} onChange={setGranted} locked={locked} />

      <AnimatePresence>
        {dirty && !locked && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="sticky bottom-4 mx-4 mb-4 flex items-center justify-between gap-3 rounded-2xl border border-volt/40 bg-surface/95 px-4 py-3 shadow-glow backdrop-blur-xl"
          >
            <span className="text-sm font-medium text-fg">{t('Unsaved changes to {role}', { role: roleLabel })}</span>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setGranted(original)
                  setName(role.name)
                }}
              >
                {t('Discard')}
              </Button>
              <Button size="sm" onClick={() => save.mutate()} loading={save.isPending}>
                {t('Save changes')}
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        onConfirm={() => remove.mutate()}
        loading={remove.isPending}
        icon={Trash2}
        title={t('Delete the {role} role?', { role: roleLabel })}
        description={
          !holders
            ? t('Nobody has this role, so it can be removed safely.')
            : holders === 1
              ? t('1 person still has this role — give them another role first.')
              : t('{count} people still have this role — give them another role first.', { count: holders })
        }
        confirmLabel={t('Delete role')}
      />
    </Card>
  )
}

/** Rows = resources, columns = view/create/update/delete. Click a cell, or a row name to toggle the whole row. */
function PermissionMatrix({ groups, granted, onChange, locked }) {
  const t = useT()
  const toggle = (perm) => {
    if (locked) return
    const next = new Set(granted)
    next.has(perm) ? next.delete(perm) : next.add(perm)
    onChange(next)
  }
  const toggleRow = (perms) => {
    if (locked) return
    const all = perms.every((p) => granted.has(p))
    const next = new Set(granted)
    perms.forEach((p) => (all ? next.delete(p) : next.add(p)))
    onChange(next)
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-line">
            <th className="px-5 py-3 text-start text-[11px] font-bold tracking-[0.12em] text-muted uppercase">{t('Area')}</th>
            {ACTIONS.map((a) => (
              <th key={a} className="px-3 py-3 text-center text-[11px] font-bold tracking-[0.12em] text-muted uppercase">
                {t(titleCase(a))}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Object.entries(groups).map(([resource, perms], ri) => {
            const meta = RESOURCE[resource] ?? { label: titleCase(resource), icon: ShieldCheck }
            const area = t(meta.label)
            const count = perms.filter((p) => granted.has(p)).length
            return (
              <motion.tr
                key={resource}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: ri * 0.03, duration: 0.35 }}
                className="border-b border-line/60 last:border-0"
              >
                <td className="px-5 py-2.5">
                  <button type="button" onClick={() => toggleRow(perms)} disabled={locked} className="group flex items-center gap-3 text-start disabled:cursor-default">
                    <span
                      className={cn(
                        'grid size-8 place-items-center rounded-lg transition-colors',
                        count ? 'bg-volt-soft text-volt-strong dark:text-volt' : 'bg-surface-2 text-muted',
                      )}
                    >
                      <meta.icon className="size-4" />
                    </span>
                    <span>
                      <span className="block font-semibold text-fg">{area}</span>
                      <span className="block text-xs text-muted">{count ? t('{count} of {total}', { count, total: perms.length }) : t('No access')}</span>
                    </span>
                  </button>
                </td>
                {ACTIONS.map((action) => {
                  const perm = `${resource}.${action}`
                  const exists = perms.includes(perm)
                  return (
                    <td key={action} className="px-3 py-2.5 text-center">
                      {exists ? (
                        <Tick on={granted.has(perm)} onClick={() => toggle(perm)} locked={locked} label={`${area}: ${t(titleCase(action))}`} />
                      ) : (
                        <span className="text-line-strong">—</span>
                      )}
                    </td>
                  )
                })}
              </motion.tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Tick({ on, onClick, locked, label }) {
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      disabled={locked}
      onClick={onClick}
      whileTap={locked ? undefined : { scale: 0.85 }}
      className={cn(
        'mx-auto grid size-7 place-items-center rounded-lg border-2 transition-colors disabled:cursor-default',
        on ? 'border-volt bg-volt text-primary-fg dark:text-[#0a0f0c]' : 'border-line-strong bg-surface hover:border-volt/60',
      )}
    >
      <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
        <motion.path
          d="M3.5 8.5l3 3 6-7"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
          transition={{ duration: 0.25 }}
        />
      </svg>
    </motion.button>
  )
}

function CreateRoleSheet({ open, onClose, groups, onCreated }) {
  const t = useT()
  const [name, setName] = useState('')
  const [granted, setGranted] = useState(new Set())
  useEffect(() => {
    if (open) {
      setName('')
      setGranted(new Set(['reports.view']))
    }
  }, [open])

  const create = useApiMutation({
    mutationFn: () => unwrap(api.post('/admin/roles', { name, permissions: [...granted] })),
    invalidate: [['roles']],
    success: (res) => t('{role} created', { role: t(titleCase(res.role.name)) }),
    onSuccess: (res) => {
      onCreated(res.role)
      onClose()
    },
  })

  return (
    <Sheet
      open={open}
      onClose={onClose}
      width={720}
      title={t('New role')}
      description={t('Name it after the job (e.g. night-shift-support). Only lowercase letters, numbers and dashes.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => create.mutate()} loading={create.isPending} disabled={!name || !granted.size}>
            <Check className="size-4" /> {t('Create role')}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Input
          label={t('Role name')}
          value={name}
          onChange={(e) => setName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))}
          error={create.errors.name}
          placeholder="night-shift-support"
          data-autofocus
        />
        <div className="overflow-hidden rounded-2xl border border-line">
          <PermissionMatrix groups={groups} granted={granted} onChange={setGranted} />
        </div>
        {create.errors.permissions && <p className="text-xs text-bad">{create.errors.permissions}</p>}
      </div>
    </Sheet>
  )
}
