import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { Copy, KeyRound, Mail, MailWarning, MapPin, Plus, ShieldCheck, UserCheck, UserCog, UserX, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Field'
import { Menu } from '../../components/ui/Menu'
import { Sheet } from '../../components/ui/Overlay'
import { Skeleton } from '../../components/ui/Skeleton'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ErrorState } from '../../components/ErrorState'
import { Avatar } from '../../components/Avatar'
import { useSpotlight } from '../../motion/interactive'
import { useStationOptions } from '../chargers/queries'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { photos } from '../../lib/photos'
import { titleCase } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
const FIXED_STAFF_ROLES = ['super-admin', 'support-staff', 'station-manager']
const ROLE_TONE = { 'super-admin': 'volt', 'support-staff': 'info', 'station-manager': 'ok' }

/** Staff roles to pick from (every role except the driver one). */
function useStaffRoles() {
  const { can } = useAuth()
  const roles = useQuery({
    queryKey: ['roles'],
    queryFn: () => unwrap(api.get('/admin/roles')).then((d) => d.roles),
    enabled: can('roles.view'),
  })
  return roles.data ? roles.data.map((r) => r.name).filter((n) => n !== 'ev-user') : FIXED_STAFF_ROLES
}

export default function StaffPage() {
  const t = useT()
  const { can, user: me } = useAuth()
  const [adding, setAdding] = useState(false)
  const [roleFor, setRoleFor] = useState(null)
  const [statusFor, setStatusFor] = useState(null)

  const staff = useQuery({
    queryKey: ['admins'],
    queryFn: () => unwrap(api.get('/admin/admins')).then((d) => d.admins),
  })
  const list = staff.data ?? []
  const count = (role) => list.filter((a) => a.roles?.some((r) => r.name === role)).length

  const suspended = statusFor?.status === 'suspended'
  const toggle = useApiMutation({
    mutationFn: () => unwrap(api.patch(`/admin/admins/${statusFor.id}/status`, { status: suspended ? 'active' : 'suspended' })),
    invalidate: [['admins']],
    success: () =>
      suspended ? t('{name} can sign in again', { name: statusFor.full_name }) : t('{name} is disabled and signed out', { name: statusFor.full_name }),
    onSuccess: () => setStatusFor(null),
  })

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.stations}
        position="35% 55%"
        eyebrow={t('People')}
        title={t('Staff')}
        description={t(
          'Everyone who can sign in to this dashboard. New accounts confirm their email before their first sign-in, and every sign-in needs a code sent by email.',
        )}
        stats={
          <>
            <HeroChip icon={UserCog} value={list.length} label={t('staff accounts')} />
            <HeroChip icon={ShieldCheck} value={count('super-admin')} label={t('super admins')} />
            <HeroChip icon={MapPin} value={count('station-manager')} label={t('station managers')} />
          </>
        }
        actions={
          can('users.create') && (
            <Button onClick={() => setAdding(true)}>
              <Plus className="size-4" /> {t('Add staff member')}
            </Button>
          )
        }
      />

      {staff.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[190px] rounded-2xl" />
          ))}
        </div>
      ) : staff.isError ? (
        <Card>
          <ErrorState error={staff.error} onRetry={() => staff.refetch()} />
        </Card>
      ) : (
        <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.07 } } }} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((a) => (
            <StaffCard key={a.id} admin={a} isMe={a.id === me?.id} onRole={() => setRoleFor(a)} onStatus={() => setStatusFor(a)} />
          ))}
        </motion.div>
      )}

      <AddStaffSheet open={adding} onClose={() => setAdding(false)} />
      <RoleSheet admin={roleFor} onClose={() => setRoleFor(null)} />
      <ConfirmDialog
        open={!!statusFor}
        onClose={() => setStatusFor(null)}
        onConfirm={() => toggle.mutate()}
        loading={toggle.isPending}
        tone={suspended ? 'default' : 'danger'}
        icon={suspended ? UserCheck : UserX}
        title={suspended ? t('Re-enable {name}?', { name: statusFor?.full_name }) : t('Disable {name}?', { name: statusFor?.full_name })}
        description={
          suspended
            ? t('They can sign in to the dashboard again.')
            : t('They are signed out immediately and can’t sign in until you re-enable the account.')
        }
        confirmLabel={suspended ? t('Re-enable') : t('Disable account')}
      />
    </div>
  )
}

function StaffCard({ admin: a, isMe, onRole, onStatus }) {
  const t = useT()
  const { can } = useAuth()
  const spotlight = useSpotlight()
  const role = a.roles?.[0]?.name
  const suspended = a.status === 'suspended'
  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.55, ease } } }}
      whileHover={{ y: -3 }}
      onPointerMove={spotlight}
      className={cn('spotlight relative rounded-2xl border border-line bg-surface p-5 shadow-card', suspended && 'opacity-70')}
    >
      <div className="flex items-start gap-4">
        <Avatar name={a.full_name} size={52} className={cn(suspended && 'grayscale')} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-display text-base font-semibold text-fg">{a.full_name}</h3>
            {isMe && <span className="rounded-md bg-surface-3 px-1.5 py-0.5 text-[10px] font-bold text-muted uppercase">{t('You')}</span>}
          </div>
          <p className="flex items-center gap-1.5 truncate text-xs text-muted">
            <Mail className="size-3 shrink-0" /> {a.email}
          </p>
        </div>
        {!isMe && (
          <Menu
            label={t('Actions for {name}', { name: a.full_name })}
            items={[
              { label: t('Change role'), icon: UserCog, onClick: onRole, hidden: !can('users.update') },
              {
                label: suspended ? t('Re-enable account') : t('Disable account'),
                icon: suspended ? UserCheck : UserX,
                tone: suspended ? undefined : 'danger',
                onClick: onStatus,
                hidden: !can('users.update'),
              },
            ]}
          />
        )}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {role && (
          <Badge tone={ROLE_TONE[role] ?? 'neutral'} dot>
            {t(titleCase(role))}
          </Badge>
        )}
        {a.station && (
          <span className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-fg">
            <MapPin className="size-3" /> {a.station.name}
          </span>
        )}
        {suspended && <Badge tone="bad">{t('Disabled')}</Badge>}
        {!a.email_verified_at && (
          <span className="inline-flex items-center gap-1 rounded-full bg-warn-soft px-2.5 py-0.5 text-xs font-semibold text-warn">
            <MailWarning className="size-3" /> {t('Email not confirmed')}
          </span>
        )}
      </div>
    </motion.div>
  )
}

/** A readable random password: 3 words-ish chunks + digits, easy to pass on. */
function generatePassword() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  const pick = () => chars[crypto.getRandomValues(new Uint32Array(1))[0] % chars.length]
  return Array.from({ length: 3 }, () => Array.from({ length: 4 }, pick).join('')).join('-')
}

function AddStaffSheet({ open, onClose }) {
  const t = useT()
  const roles = useStaffRoles()
  const stations = useStationOptions()
  const blank = { full_name: '', email: '', password: '', role: 'support-staff', station_id: '' }
  const [form, setForm] = useState(blank)
  useEffect(() => {
    if (open) setForm(blank)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  const needsStation = form.role === 'station-manager'

  const save = useApiMutation({
    mutationFn: () =>
      unwrap(
        api.post('/admin/admins', {
          ...form,
          password_confirmation: form.password,
          station_id: needsStation ? Number(form.station_id) || null : form.station_id ? Number(form.station_id) : null,
        }),
      ),
    invalidate: [['admins']],
    success: (res) => t('{name} added — a confirmation link was emailed to them', { name: res.admin.full_name }),
    onSuccess: onClose,
  })

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('Add a staff member')}
      description={t('They’ll get an email to confirm their address. After that, they sign in with this password and an emailed code.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="staff-form" loading={save.isPending}>
            {t('Create account')}
          </Button>
        </>
      }
    >
      <form
        id="staff-form"
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
      >
        <Input label={t('Full name')} value={form.full_name} onChange={(e) => set('full_name', e.target.value)} error={save.errors.full_name} data-autofocus />
        <Input label={t('Work email')} icon={Mail} type="email" value={form.email} onChange={(e) => set('email', e.target.value)} error={save.errors.email} />
        <Input
          label={t('Temporary password')}
          icon={KeyRound}
          value={form.password}
          onChange={(e) => set('password', e.target.value)}
          error={save.errors.password}
          hint={t('At least 8 characters. Share it privately; they can reset it later.')}
          trailing={
            <span className="-me-1.5 flex gap-1">
              <button
                type="button"
                onClick={() => set('password', generatePassword())}
                className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
                aria-label={t('Generate a password')}
                title={t('Generate')}
              >
                <Wand2 className="size-4" />
              </button>
              {form.password && (
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(form.password).then(() => toast.success(t('Password copied')))}
                  className="grid size-8 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg"
                  aria-label={t('Copy password')}
                  title={t('Copy')}
                >
                  <Copy className="size-4" />
                </button>
              )}
            </span>
          }
        />
        <Select label={t('Role')} value={form.role} onChange={(e) => set('role', e.target.value)} error={save.errors.role}>
          {roles.map((r) => (
            <option key={r} value={r}>
              {t(titleCase(r))}
            </option>
          ))}
        </Select>
        <Select
          label={needsStation ? t('Station') : t('Station (optional)')}
          value={form.station_id}
          onChange={(e) => set('station_id', e.target.value)}
          error={save.errors.station_id}
          hint={needsStation ? t('A station manager only sees this station’s data.') : t('Tie the account to one station to limit what it sees.')}
        >
          <option value="">{needsStation ? t('Choose a station…') : t('Whole network')}</option>
          {stations.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </form>
    </Sheet>
  )
}

function RoleSheet({ admin: requested, onClose }) {
  const t = useT()
  const roles = useStaffRoles()
  const stations = useStationOptions()
  const [admin, setAdmin] = useState(requested)
  const [role, setRole] = useState('')
  const [stationId, setStationId] = useState('')
  useEffect(() => {
    if (!requested) return
    setAdmin(requested)
    setRole(requested.roles?.[0]?.name ?? '')
    setStationId(requested.station_id ?? '')
  }, [requested])
  const options = useMemo(() => (role && !roles.includes(role) ? [...roles, role] : roles), [roles, role])

  const save = useApiMutation({
    mutationFn: () => unwrap(api.patch(`/admin/admins/${admin.id}/roles`, { roles: [role], station_id: stationId ? Number(stationId) : null })),
    invalidate: [['admins']],
    success: () => t('{name} is now {role}', { name: admin.full_name, role: t(titleCase(role)) }),
    onSuccess: onClose,
  })

  return (
    <Sheet
      open={!!requested}
      onClose={onClose}
      title={admin ? t('Role for {name}', { name: admin.full_name }) : t('Role')}
      description={t('Their permissions change on their next page load.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={role === 'station-manager' && !stationId}>
            {t('Save')}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Select label={t('Role')} value={role} onChange={(e) => setRole(e.target.value)} error={save.errors.roles}>
          {options.map((r) => (
            <option key={r} value={r}>
              {t(titleCase(r))}
            </option>
          ))}
        </Select>
        <Select
          label={t('Station')}
          value={stationId}
          onChange={(e) => setStationId(e.target.value)}
          error={save.errors.station_id}
          hint={role === 'station-manager' ? t('Required for station managers.') : undefined}
        >
          <option value="">{t('Whole network')}</option>
          {stations.data?.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
      </div>
    </Sheet>
  )
}
