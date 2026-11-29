import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LifeBuoy, MessageSquarePlus, Send } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { StatusBadge } from '../../components/ui/Badge'
import { Input } from '../../components/ui/Input'
import { Select, Textarea } from '../../components/ui/Field'
import { Dialog, Sheet } from '../../components/ui/Overlay'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { useApiMutation } from '../../lib/mutations'
import { cn } from '../../lib/cn'
import { dateTime, titleCase } from '../../lib/format'
import { dget, dpost } from '../driverApi'
import { Pager } from './History'

export default function Support() {
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [openId, setOpenId] = useState(null)

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['driver', 'tickets', page],
    queryFn: () => dget('/tickets', { page }).then((d) => d.tickets),
    placeholderData: (prev) => prev,
    refetchInterval: 20_000,
  })
  const list = data?.data ?? []

  return (
    <div>
      <PageHeader
        eyebrow="Help"
        title="Support"
        description="Tell us about a charger, a payment or your account. Our team replies here."
        actions={
          <Button onClick={() => setCreating(true)}>
            <MessageSquarePlus className="size-4" /> New ticket
          </Button>
        }
      />

      {error && !data ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : !list.length ? (
        <Card>
          <EmptyState icon={LifeBuoy} title="No tickets" description="If something goes wrong, open a ticket and we will help." />
        </Card>
      ) : (
        <div className="space-y-3">
          {list.map((t) => (
            <Card key={t.id} interactive spotlight={false} className="cursor-pointer p-4 sm:p-5" onClick={() => setOpenId(t.id)}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-[200px] flex-1">
                  <div className="font-display text-[15px] font-semibold text-fg">{t.subject}</div>
                  <div className="mt-0.5 text-xs text-muted">
                    {titleCase(t.category)} · {dateTime(t.created_at)} · {t.replies_count} {t.replies_count === 1 ? 'reply' : 'replies'}
                  </div>
                </div>
                <StatusBadge status={t.status} />
              </div>
            </Card>
          ))}
        </div>
      )}
      <Pager page={page} last={data?.last_page} onPage={setPage} />

      <NewTicket open={creating} onClose={() => setCreating(false)} onCreated={(id) => setOpenId(id)} />
      <Thread id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}

function NewTicket({ open, onClose, onCreated }) {
  const [form, setForm] = useState({ category: 'charger', subject: '', description: '' })
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const create = useApiMutation({
    mutationFn: () => dpost('/tickets', form),
    invalidate: [['driver', 'tickets']],
    success: 'Ticket sent',
    onSuccess: (data) => {
      setForm({ category: 'charger', subject: '', description: '' })
      onClose()
      onCreated?.(data.ticket.id)
    },
  })

  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={LifeBuoy}
      title="New support ticket"
      className="max-w-lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => create.mutate()} loading={create.isPending} disabled={!form.subject || !form.description}>
            Send ticket
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Select label="What is it about?" value={form.category} onChange={set('category')}>
          {['charger', 'payment', 'reservation', 'account', 'other'].map((c) => (
            <option key={c} value={c}>
              {titleCase(c)}
            </option>
          ))}
        </Select>
        <Input label="Subject" value={form.subject} onChange={set('subject')} error={create.errors.subject} />
        <Textarea label="Describe the problem" rows={4} value={form.description} onChange={set('description')} error={create.errors.description} />
      </div>
    </Dialog>
  )
}

function Thread({ id, onClose }) {
  const [message, setMessage] = useState('')
  const { data: ticket } = useQuery({
    queryKey: ['driver', 'ticket', id],
    queryFn: () => dget(`/tickets/${id}`).then((d) => d.ticket),
    enabled: !!id,
    refetchInterval: 10_000,
  })

  const reply = useApiMutation({
    mutationFn: () => dpost(`/tickets/${id}/reply`, { message }),
    invalidate: [['driver', 'ticket'], ['driver', 'tickets']],
    onSuccess: () => setMessage(''),
  })

  const closed = ticket?.status === 'closed'

  return (
    <Sheet open={!!id} onClose={onClose} title={ticket?.subject ?? 'Ticket'} description={ticket ? `${titleCase(ticket.category)} · ${ticket.status.replace('_', ' ')}` : undefined} width={520}>
      {!ticket ? (
        <Skeleton className="h-40 rounded-2xl" />
      ) : (
        <div className="flex h-full flex-col gap-4">
          <div className="rounded-2xl border border-line bg-surface-2/60 p-4 text-sm leading-relaxed text-fg">{ticket.description}</div>
          <div className="space-y-3">
            {ticket.replies?.map((r) => (
              <div key={r.id} className={cn('max-w-[88%] rounded-2xl px-4 py-2.5 text-sm', r.is_staff ? 'bg-volt-soft text-fg' : 'ms-auto border border-line bg-surface-2')}>
                <div className="mb-0.5 text-[11px] font-semibold text-muted">
                  {r.is_staff ? 'Support team' : 'You'} · {dateTime(r.created_at)}
                </div>
                {r.message}
              </div>
            ))}
          </div>
          {closed ? (
            <p className="text-sm text-muted">This ticket is closed.</p>
          ) : (
            <div className="mt-auto flex items-end gap-2">
              <div className="flex-1">
                <Textarea rows={2} placeholder="Write a reply" value={message} onChange={(e) => setMessage(e.target.value)} />
              </div>
              <Button onClick={() => reply.mutate()} loading={reply.isPending} disabled={!message.trim()} aria-label="Send reply">
                <Send className="size-4" />
              </Button>
            </div>
          )}
        </div>
      )}
    </Sheet>
  )
}
