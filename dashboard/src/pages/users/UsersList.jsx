import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Search, UserCheck, UserX, Users } from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { StatusBadge } from '../../components/ui/Badge'
import { Segmented } from '../../components/ui/Field'
import { DataTable } from '../../components/ui/DataTable'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Avatar } from '../../components/Avatar'
import { api, unwrap } from '../../lib/api'
import { useDebounced } from '../../lib/hooks'
import { photos } from '../../lib/photos'
import { date } from '../../lib/format'
import { useT } from '../../i18n'

const STATUSES = [
  { value: '', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
]

const useStatusCount = (status) =>
  useQuery({
    queryKey: ['users', 'count', status],
    queryFn: () => unwrap(api.get('/admin/users', { params: { status: status || undefined } })).then((d) => d.users.total),
  })

export default function UsersList() {
  const t = useT()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const q = useDebounced(search.trim(), 300)
  useEffect(() => setPage(1), [q, status])

  const total = useStatusCount('')
  const active = useStatusCount('active')
  const suspended = useStatusCount('suspended')

  const users = useQuery({
    queryKey: ['users', 'list', q, status, page],
    queryFn: () => unwrap(api.get('/admin/users', { params: { search: q || undefined, status: status || undefined, page } })).then((d) => d.users),
    placeholderData: keepPreviousData,
  })

  const columns = [
    {
      key: 'name',
      header: t('Driver'),
      cell: (u) => (
        <div className="flex items-center gap-3">
          <Avatar name={u.full_name} size={36} />
          <div className="min-w-0">
            <div className="max-w-[220px] truncate font-semibold text-fg">{u.full_name}</div>
            <div className="max-w-[220px] truncate text-xs text-muted">{u.email ?? t('No email')}</div>
          </div>
        </div>
      ),
    },
    { key: 'phone', header: t('Phone'), cell: (u) => <span className="whitespace-nowrap text-fg tabular">{u.phone ?? '—'}</span> },
    { key: 'vehicles', header: t('Vehicles'), align: 'right', cell: (u) => <span className="text-fg tabular">{u.vehicles_count}</span> },
    { key: 'sessions', header: t('Sessions'), align: 'right', cell: (u) => <span className="text-fg tabular">{u.charging_sessions_count}</span> },
    { key: 'status', header: t('Status'), cell: (u) => <StatusBadge status={u.status} /> },
    { key: 'joined', header: t('Joined'), cell: (u) => <span className="text-xs whitespace-nowrap text-muted">{date(u.created_at)}</span> },
  ]

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.login}
        position="50% 60%"
        eyebrow={t('People')}
        title={t('EV drivers')}
        description={t('Everyone using the driver app — their vehicles, charging history and wallet, in one place.')}
        stats={
          <>
            <HeroChip icon={Users} value={total.data ?? '—'} label={t('drivers')} />
            <HeroChip icon={UserCheck} value={active.data ?? '—'} label={t('active')} />
            <HeroChip icon={UserX} value={suspended.data ?? '—'} label={t('suspended')} />
          </>
        }
      />

      <Card spotlight={false}>
        <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center">
          <label className="flex h-10 flex-1 items-center gap-2.5 rounded-xl border border-line-strong bg-surface px-3 focus-within:border-volt focus-within:ring-4 focus-within:ring-volt-soft md:max-w-sm">
            <Search className="size-4 text-muted" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Name, phone or email…')}
              className="h-full w-full bg-transparent text-sm text-fg outline-none placeholder:text-muted/70"
              aria-label={t('Search drivers')}
            />
          </label>
          <Segmented
            value={status}
            onChange={setStatus}
            options={STATUSES.map((o) => ({ ...o, label: t(o.label) }))}
            size="sm"
            layoutId="user-status"
            className="md:w-80"
          />
        </div>
        {users.isError && !users.data ? (
          <ErrorState error={users.error} onRetry={() => users.refetch()} />
        ) : (
          <DataTable
            columns={columns}
            rows={users.data?.data}
            loading={users.isLoading}
            dim={users.isPlaceholderData}
            onRowClick={(u) => navigate(`/users/${u.id}`)}
            empty={
              <EmptyState icon={Users} title={t('No drivers found')} description={q ? t('Nobody matches “{q}”.', { q }) : t('No drivers with this status.')} />
            }
            mobile={(u) => (
              <div className="flex items-center gap-3">
                <Avatar name={u.full_name} size={38} />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-fg">{u.full_name}</div>
                  <div className="truncate text-xs text-muted">
                    {u.phone} · {u.charging_sessions_count === 1 ? t('1 session') : t('{count} sessions', { count: u.charging_sessions_count })}
                  </div>
                </div>
                <StatusBadge status={u.status} />
              </div>
            )}
          />
        )}
        <div className="border-t border-line px-5 py-3">
          <Pagination meta={users.data} onPage={setPage} />
        </div>
      </Card>
    </div>
  )
}
