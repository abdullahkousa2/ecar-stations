import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'motion/react'
import { ArrowUpRight, Banknote, CircleDollarSign, Hash, RotateCcw, User } from 'lucide-react'
import { Sheet, Dialog } from '../../components/ui/Overlay'
import { Button } from '../../components/ui/Button'
import { Textarea } from '../../components/ui/Field'
import { StatusBadge } from '../../components/ui/Badge'
import { Skeleton } from '../../components/ui/Skeleton'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ErrorState } from '../../components/ErrorState'
import { Odometer } from '../../components/Odometer'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { METHOD, PAYMENT_TYPE } from '../../lib/payments'
import { dateTime, money, number } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { useT } from '../../i18n'

const INVALIDATE = [['payments'], ['sessions'], ['wallet'], ['wallet-transactions'], ['dashboard']]
const fmtMoney = (v) => money(v)

export function PaymentSheet({ id: requested, onClose }) {
  const t = useT()
  const { can } = useAuth()
  const [id, setId] = useState(requested)
  useEffect(() => {
    if (requested) setId(requested)
  }, [requested])
  const [dialog, setDialog] = useState(null) // 'cash' | 'refund'
  const [reason, setReason] = useState('')

  const query = useQuery({
    queryKey: ['payments', 'detail', id],
    queryFn: () => unwrap(api.get(`/admin/payments/${id}`)).then((d) => d.payment),
    enabled: !!id,
  })
  const p = query.data

  const confirmCash = useApiMutation({
    mutationFn: () => unwrap(api.patch(`/admin/payments/${id}/confirm-cash`)),
    invalidate: INVALIDATE,
    success: t('Cash payment #{id} confirmed', { id }),
    onSuccess: () => setDialog(null),
  })
  const refund = useApiMutation({
    mutationFn: () => unwrap(api.post(`/admin/payments/${id}/refund`, { reason })),
    invalidate: INVALIDATE,
    success: t('Payment #{id} refunded', { id }),
    onSuccess: () => {
      setDialog(null)
      setReason('')
    },
  })

  const canUpdate = can('payments.update')
  const cashable = p && p.type === 'charging' && p.status === 'pending' && (!p.method || p.method === 'cash')
  const refundable = p && p.type === 'charging' && p.status === 'paid' && Number(p.amount) > 0
  const Method = p?.method ? METHOD[p.method]?.icon : CircleDollarSign
  const amount = p ? money(p.amount) : ''

  return (
    <Sheet
      open={!!requested}
      onClose={onClose}
      title={p ? t('Payment #{id}', { id: p.id }) : t('Payment')}
      description={p ? t(PAYMENT_TYPE[p.type]) : ''}
      footer={
        canUpdate && (cashable || refundable) ? (
          <>
            {cashable && (
              <Button onClick={() => setDialog('cash')}>
                <Banknote className="size-4" /> {t('Confirm cash received')}
              </Button>
            )}
            {refundable && (
              <Button variant="danger" onClick={() => setDialog('refund')}>
                <RotateCcw className="size-4" /> {t('Refund')}
              </Button>
            )}
          </>
        ) : null
      }
    >
      {!p ? (
        query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <div className="space-y-3">
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-48 rounded-2xl" />
          </div>
        )
      ) : (
        <div className="space-y-5">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-line bg-surface-2 p-5">
            <div className="flex items-start justify-between gap-3">
              <Odometer value={Number(p.amount)} format={fmtMoney} className="font-display text-[44px] font-semibold tracking-tighter text-fg" />
              <StatusBadge status={p.status} />
            </div>
            <div className="mt-2 flex items-center gap-2 text-sm text-muted">
              {Method && <Method className="size-4" />}
              {p.method ? t(METHOD[p.method]?.label) : t('No method chosen yet')}
            </div>
          </motion.div>

          <dl className="space-y-3 text-sm">
            <Item label={t('Driver')} icon={User} value={p.user ? `${p.user.full_name} · ${p.user.phone ?? ''}` : '—'} />
            <Item label={t('Created')} value={dateTime(p.created_at)} />
            <Item label={t('Paid')} value={p.paid_at ? dateTime(p.paid_at) : '—'} />
            {p.transaction_reference && <Item label={t('Reference')} icon={Hash} value={<code className="text-xs">{p.transaction_reference}</code>} />}
          </dl>

          {p.charging_session && (
            <Link
              to={`/sessions/${p.charging_session.id}`}
              className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3 text-sm transition-colors hover:border-line-strong"
            >
              <span>
                <span className="font-semibold text-fg">{t('Session #{id}', { id: p.charging_session.id })}</span>
                <span className="text-muted">
                  {' '}
                  · {number(p.charging_session.energy_consumed_kwh)} kWh · {dateTime(p.charging_session.start_time)}
                </span>
              </span>
              <ArrowUpRight className="rtl:-scale-x-100 size-4 text-muted" />
            </Link>
          )}

          {p.status === 'refunded' && (
            <div className="rounded-2xl border border-info/30 bg-info-soft p-4 text-sm">
              <div className="font-semibold text-info">{p.refunded_at ? t('Refunded {when}', { when: dateTime(p.refunded_at) }) : t('Refunded')}</div>
              <div className="mt-1 text-fg">{p.refund_reason}</div>
              {p.refund_reference && <code className="mt-1 block text-xs text-muted">{p.refund_reference}</code>}
            </div>
          )}

          {cashable && (
            <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-xs text-muted">
              {t('The driver hasn’t paid yet. If they paid at the station in cash, confirm it here — the session is then marked as paid.')}
            </p>
          )}
        </div>
      )}

      <ConfirmDialog
        open={dialog === 'cash'}
        onClose={() => setDialog(null)}
        onConfirm={() => confirmCash.mutate()}
        loading={confirmCash.isPending}
        tone="default"
        icon={Banknote}
        title={t('Confirm {amount} received in cash?', { amount })}
        description={t('Only confirm after you have the money in hand. The payment is marked as paid by cash.')}
        confirmLabel={t('Yes, cash received')}
      />
      <Dialog
        open={dialog === 'refund'}
        onClose={() => setDialog(null)}
        icon={RotateCcw}
        tone="danger"
        title={t('Refund {amount}?', { amount })}
        description={
          !p
            ? ''
            : p.method === 'stripe'
              ? t('The full amount goes back to the driver’s card through Stripe. This can’t be undone.')
              : t('The full amount goes to the driver’s in-app wallet. This can’t be undone.')
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialog(null)}>
              {t('Cancel')}
            </Button>
            <Button variant="danger" onClick={() => refund.mutate()} loading={refund.isPending} disabled={!reason.trim()}>
              {t('Refund {amount}', { amount })}
            </Button>
          </>
        }
      >
        <Textarea
          label={t('Reason')}
          data-autofocus
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={refund.errors.reason}
          placeholder={t('e.g. Charger fault stopped the session early.')}
        />
      </Dialog>
    </Sheet>
  )
}

function Item({ label, value, icon: Icon }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="flex items-center gap-1.5 text-muted">
        {Icon && <Icon className="size-3.5" />}
        {label}
      </dt>
      <dd className="min-w-0 truncate text-end font-medium text-fg">{value}</dd>
    </div>
  )
}
