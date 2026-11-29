import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowLeft,
  BatteryCharging,
  CircleDot,
  Inbox,
  LifeBuoy,
  Lock,
  MapPin,
  MessageSquare,
  SendHorizontal,
  UserRoundCheck,
} from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Select, Segmented, Switch } from '../../components/ui/Field'
import { Skeleton } from '../../components/ui/Skeleton'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Avatar } from '../../components/Avatar'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { photos } from '../../lib/photos'
import { dateTime, relative, titleCase } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
const STATUS = {
  open: { label: 'Open', marked: 'Ticket marked open', color: 'var(--warn)' },
  in_progress: { label: 'In progress', marked: 'Ticket marked in progress', color: 'var(--info)' },
  resolved: { label: 'Resolved', marked: 'Ticket marked resolved', color: 'var(--ok)' },
  closed: { label: 'Closed', marked: 'Ticket marked closed', color: 'var(--faint)' },
}
const CATEGORIES = ['charger', 'payment', 'reservation', 'account', 'other']

const useCount = (status) =>
  useQuery({
    queryKey: ['tickets', 'count', status],
    queryFn: () => unwrap(api.get('/admin/tickets', { params: { status } })).then((d) => d.tickets.total),
  })

export default function TicketsPage() {
  const t = useT()
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('id') ? Number(params.get('id')) : null
  const select = (id) => setParams(id ? { id: String(id) } : {}, { replace: false })

  const [status, setStatus] = useState('open')
  const [category, setCategory] = useState('')
  const [mine, setMine] = useState(false)
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [status, category, mine])

  const openCount = useCount('open')
  const progressCount = useCount('in_progress')
  const resolvedCount = useCount('resolved')

  const tickets = useQuery({
    queryKey: ['tickets', 'list', { status, category, mine, page }],
    queryFn: () =>
      unwrap(api.get('/admin/tickets', { params: { status: status || undefined, category: category || undefined, mine: mine ? 1 : undefined, page } })).then(
        (d) => d.tickets,
      ),
    placeholderData: keepPreviousData,
    refetchInterval: 20_000,
  })
  const list = tickets.data?.data ?? []

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.empty}
        position="50% 55%"
        eyebrow={t('Support')}
        title={t('Support tickets')}
        description={t('Questions and problems from drivers, and issues reported on chargers. Reply here — the driver gets it in the app straight away.')}
        stats={
          <>
            <HeroChip icon={Inbox} value={openCount.data ?? '—'} label={t('open')} />
            <HeroChip icon={CircleDot} value={progressCount.data ?? '—'} label={t('in progress')} />
            <HeroChip icon={UserRoundCheck} value={resolvedCount.data ?? '—'} label={t('resolved')} />
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[400px_minmax(0,1fr)]">
        {/* inbox */}
        <Card spotlight={false} className={cn('flex min-h-[560px] flex-col overflow-hidden', selectedId && 'hidden lg:flex')}>
          <div className="space-y-3 border-b border-line p-3">
            <Segmented
              value={status}
              onChange={setStatus}
              size="sm"
              layoutId="ticket-status"
              options={[{ value: '', label: t('All') }, ...Object.entries(STATUS).map(([value, s]) => ({ value, label: t(s.label) }))]}
            />
            <div className="flex items-center gap-3">
              <Select value={category} onChange={(e) => setCategory(e.target.value)} className="flex-1" aria-label={t('Category')}>
                <option value="">{t('All categories')}</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t(titleCase(c))}
                  </option>
                ))}
              </Select>
              <Switch checked={mine} onChange={setMine} label={t('Mine')} />
            </div>
          </div>
          <div className={cn('flex-1 overflow-y-auto transition-opacity', tickets.isPlaceholderData && 'opacity-60')}>
            {tickets.isLoading ? (
              <div className="space-y-2 p-3">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20 rounded-xl" />
                ))}
              </div>
            ) : tickets.isError ? (
              <ErrorState error={tickets.error} onRetry={() => tickets.refetch()} />
            ) : list.length === 0 ? (
              <EmptyState icon={LifeBuoy} title={t('Inbox zero')} description={t('No tickets match these filters.')} />
            ) : (
              <motion.ul initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.04 } } }} className="divide-y divide-line">
                {list.map((ticket) => (
                  <motion.li key={ticket.id} variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0, transition: { duration: 0.35, ease } } }}>
                    <button
                      onClick={() => select(ticket.id)}
                      className={cn('relative flex w-full gap-3 px-4 py-3.5 text-start transition-colors hover:bg-surface-2', ticket.id === selectedId && 'bg-surface-2')}
                    >
                      {ticket.id === selectedId && (
                        <motion.span layoutId="ticket-active" className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-volt" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                      )}
                      <Avatar name={ticket.user?.full_name} size={34} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-fg">{ticket.subject}</span>
                          <span className="shrink-0 text-[11px] text-muted">{relative(ticket.updated_at ?? ticket.created_at)}</span>
                        </span>
                        <span className="block truncate text-xs text-muted">
                          #{ticket.id} · {ticket.user?.full_name} · {t(titleCase(ticket.category))}
                        </span>
                        <span className="mt-1.5 flex items-center gap-3 text-[11px] font-semibold">
                          <span className="inline-flex items-center gap-1.5" style={{ color: STATUS[ticket.status]?.color }}>
                            <span className="size-1.5 rounded-full bg-current" /> {t(STATUS[ticket.status]?.label)}
                          </span>
                          <span className="inline-flex items-center gap-1 text-muted">
                            <MessageSquare className="size-3" /> {ticket.replies_count}
                          </span>
                          {ticket.assignee && <span className="truncate text-muted">{t('→ {name}', { name: ticket.assignee.full_name })}</span>}
                        </span>
                      </span>
                    </button>
                  </motion.li>
                ))}
              </motion.ul>
            )}
          </div>
          <div className="border-t border-line px-4 py-2.5">
            <Pagination meta={tickets.data} onPage={setPage} />
          </div>
        </Card>

        {/* conversation */}
        <div className={cn(!selectedId && 'hidden lg:block')}>
          <AnimatePresence mode="wait">
            {selectedId ? (
              <motion.div key={selectedId} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.3, ease }}>
                <TicketThread id={selectedId} onBack={() => select(null)} />
              </motion.div>
            ) : (
              <Card spotlight={false} className="grid min-h-[560px] place-items-center">
                <EmptyState icon={MessageSquare} title={t('Pick a ticket')} description={t('Choose a conversation on the left to read it and reply.')} />
              </Card>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}

function useSupportAgents() {
  const { can } = useAuth()
  return useQuery({
    queryKey: ['admins'],
    queryFn: () => unwrap(api.get('/admin/admins')).then((d) => d.admins),
    enabled: can('users.view'),
    select: (admins) => admins.filter((a) => a.status === 'active' && a.roles?.some((r) => ['super-admin', 'support-staff'].includes(r.name))),
  })
}

function TicketThread({ id, onBack }) {
  const t = useT()
  const { can, user: me } = useAuth()
  const agents = useSupportAgents()
  const [message, setMessage] = useState('')
  const bottom = useRef(null)

  const query = useQuery({
    queryKey: ['tickets', 'detail', id],
    queryFn: () => unwrap(api.get(`/admin/tickets/${id}`)).then((d) => d.ticket),
    refetchInterval: 10_000, // pick up driver replies while the thread is open
  })
  const ticket = query.data

  const messages = useMemo(() => {
    if (!ticket) return []
    return [
      { id: 'first', staff: false, author: ticket.user?.full_name, text: ticket.description, at: ticket.created_at },
      ...(ticket.replies ?? []).map((r) => ({ id: r.id, staff: !!r.is_staff, author: r.user?.full_name, text: r.message, at: r.created_at })),
    ]
  }, [ticket])

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages.length])

  const invalidate = [['tickets']]
  const update = useApiMutation({
    mutationFn: (payload) => unwrap(api.patch(`/admin/tickets/${id}`, payload)),
    invalidate,
    success: (res, payload) =>
      payload.status
        ? t(STATUS[payload.status].marked)
        : res.ticket.assignee
          ? t('Assigned to {name}', { name: res.ticket.assignee.full_name })
          : t('Unassigned'),
  })
  const reply = useApiMutation({
    mutationFn: () => unwrap(api.post(`/admin/tickets/${id}/reply`, { message })),
    invalidate,
    success: t('Reply sent to the driver'),
    onSuccess: () => setMessage(''),
  })

  if (query.isLoading) return <Skeleton className="h-[560px] rounded-2xl" />
  if (query.isError) {
    return (
      <Card>
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </Card>
    )
  }

  const canUpdate = can('tickets.update')
  const closed = ticket.status === 'closed'
  const send = () => message.trim() && !reply.isPending && reply.mutate()

  return (
    <Card spotlight={false} className="flex h-[min(760px,calc(100dvh-7rem))] min-h-[560px] flex-col overflow-hidden">
      {/* header */}
      <div className="flex flex-wrap items-start gap-3 border-b border-line p-4">
        <button onClick={onBack} className="rounded-lg p-1.5 text-muted hover:bg-surface-2 lg:hidden" aria-label={t('Back to inbox')}>
          <ArrowLeft className="rtl:-scale-x-100 size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-xs text-muted">
            #{ticket.id} · {t(titleCase(ticket.category))} · {t('opened {date}', { date: dateTime(ticket.created_at) })}
          </div>
          <h2 className="truncate font-display text-lg font-semibold text-fg">{ticket.subject}</h2>
          <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-2 px-2 py-1 font-medium text-fg">
              <Avatar name={ticket.user?.full_name} size={16} /> {ticket.user?.full_name} · {ticket.user?.phone}
            </span>
            {ticket.station && (
              <Link to={`/stations/${ticket.station.id}`} className="inline-flex items-center gap-1 rounded-lg bg-surface-2 px-2 py-1 font-medium text-fg hover:bg-surface-3">
                <MapPin className="size-3" /> {ticket.station.name}
              </Link>
            )}
            {ticket.charging_session && (
              <Link to={`/sessions/${ticket.charging_session.id}`} className="inline-flex items-center gap-1 rounded-lg bg-surface-2 px-2 py-1 font-medium text-fg hover:bg-surface-3">
                <BatteryCharging className="size-3" /> {t('Session #{id}', { id: ticket.charging_session.id })}
              </Link>
            )}
          </div>
        </div>
        {canUpdate && (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Select
              value={ticket.assigned_to ?? ''}
              onChange={(e) => update.mutate({ assigned_to: e.target.value ? Number(e.target.value) : null })}
              className="min-w-40 flex-1"
              aria-label={t('Assignee')}
            >
              <option value="">{t('Unassigned')}</option>
              {(agents.data ?? (me ? [me] : [])).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.id === me?.id ? t('Me ({name})', { name: a.full_name }) : a.full_name}
                </option>
              ))}
            </Select>
            <Select value={ticket.status} onChange={(e) => update.mutate({ status: e.target.value })} className="min-w-36 flex-1" aria-label={t('Status')}>
              {Object.entries(STATUS).map(([value, s]) => (
                <option key={value} value={value}>
                  {t(s.label)}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {/* messages */}
      <div className="flex-1 space-y-4 overflow-y-auto bg-surface-2/40 p-4 sm:p-6">
        <AnimatePresence initial={false}>
          {messages.map((m) => (
            <motion.div
              key={m.id}
              layout
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.35, ease }}
              className={cn('flex items-end gap-2.5', m.staff && 'flex-row-reverse')}
            >
              <Avatar name={m.author} size={30} />
              <div className={cn('max-w-[78%] rounded-2xl px-4 py-2.5 shadow-card', m.staff ? 'rounded-ee-md bg-primary text-primary-fg' : 'rounded-es-md border border-line bg-surface text-fg')}>
                <div className={cn('mb-0.5 text-[11px] font-semibold', m.staff ? 'text-primary-fg/70' : 'text-muted')}>
                  {m.author}
                  {m.staff ? ` · ${t('staff')}` : ''} · {dateTime(m.at)}
                </div>
                <p className="text-sm leading-relaxed whitespace-pre-wrap" dir="auto">
                  {m.text}
                </p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        <div ref={bottom} />
      </div>

      {/* composer */}
      {canUpdate &&
        (closed ? (
          <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-muted">
            <span className="flex items-center gap-2">
              <Lock className="size-4" /> {t('This ticket is closed. Reopen it to reply.')}
            </span>
            <Button size="sm" variant="secondary" onClick={() => update.mutate({ status: 'in_progress' })}>
              {t('Reopen')}
            </Button>
          </div>
        ) : (
          <form
            className="flex items-end gap-2 border-t border-line p-3"
            onSubmit={(e) => {
              e.preventDefault()
              send()
            }}
          >
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault()
                  send()
                }
              }}
              rows={Math.min(6, Math.max(1, message.split('\n').length))}
              placeholder={t('Write a reply… (Ctrl + Enter to send)')}
              className="max-h-40 min-h-11 flex-1 resize-none rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-fg outline-none placeholder:text-muted/70 focus:border-volt focus:ring-4 focus:ring-volt-soft"
              aria-label={t('Reply')}
            />
            <Button type="submit" size="icon" className="size-11" loading={reply.isPending} disabled={!message.trim()} aria-label={t('Send reply')}>
              {!reply.isPending && <SendHorizontal className="rtl:-scale-x-100 size-4" />}
            </Button>
          </form>
        ))}
    </Card>
  )
}
