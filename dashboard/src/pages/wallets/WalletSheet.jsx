import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDownLeft, ArrowUpRight, Minus, Plus, Scale } from 'lucide-react'
import { Sheet } from '../../components/ui/Overlay'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Segmented, Textarea } from '../../components/ui/Field'
import { Skeleton } from '../../components/ui/Skeleton'
import { ErrorState } from '../../components/ErrorState'
import { Odometer } from '../../components/Odometer'
import { Avatar } from '../../components/Avatar'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { TX_TYPE } from '../../lib/payments'
import { dateTime, money } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const fmtMoney = (v) => money(v)

/** A driver's wallet: balance, manual adjustment (audited), and history. */
export function WalletSheet({ user: requested, onClose }) {
  const t = useT()
  const { can } = useAuth()
  const open = !!requested
  // Keep showing the last driver while the sheet animates out.
  const [user, setUser] = useState(requested)
  useEffect(() => {
    if (requested) setUser(requested)
  }, [requested])
  const wallet = useQuery({
    queryKey: ['wallet', user?.id],
    queryFn: () => unwrap(api.get(`/admin/users/${user.id}/wallet`)),
    enabled: !!user,
  })
  const balance = Number(wallet.data?.wallet?.balance ?? 0)

  return (
    <Sheet open={open} onClose={onClose} width={560} title={t('Wallet')} description={user ? `${user.full_name}${user.phone ? ` · ${user.phone}` : ''}` : ''}>
      {!user || wallet.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-60 rounded-2xl" />
        </div>
      ) : wallet.isError ? (
        <ErrorState error={wallet.error} onRetry={() => wallet.refetch()} />
      ) : (
        <div className="space-y-6">
          <motion.div
            data-theme="dark"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(120%_120%_at_100%_0%,#1c2a12_0%,#070a09_60%)] p-5 text-white"
          >
            <div className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-volt/25 blur-3xl" />
            <div className="relative flex items-center gap-3">
              <Avatar name={user.full_name} size={40} />
              <div className="text-xs font-bold tracking-[0.14em] text-white/60 uppercase">{t('Available balance')}</div>
            </div>
            <Odometer value={balance} format={fmtMoney} className="relative mt-3 font-display text-[48px] font-semibold tracking-tighter" />
          </motion.div>

          {can('payments.update') && <AdjustForm user={user} balance={balance} />}

          <div>
            <h3 className="mb-2 font-display text-[15px] font-semibold text-fg">{t('History')}</h3>
            {wallet.data.transactions.data.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">{t('No wallet activity yet.')}</p>
            ) : (
              <motion.ul initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.03 } } }} className="divide-y divide-line rounded-2xl border border-line">
                {wallet.data.transactions.data.map((tx) => (
                  <motion.li key={tx.id} variants={{ hidden: { opacity: 0, x: -8 }, show: { opacity: 1, x: 0 } }} className="px-4 py-3">
                    <TxLine tx={tx} />
                  </motion.li>
                ))}
              </motion.ul>
            )}
          </div>
        </div>
      )}
    </Sheet>
  )
}

function AdjustForm({ user, balance }) {
  const t = useT()
  const [mode, setMode] = useState('credit')
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  useEffect(() => {
    setAmount('')
    setReason('')
  }, [user?.id])

  const value = Math.abs(Number(amount) || 0)
  const next = mode === 'credit' ? balance + value : balance - value
  const tooMuch = mode === 'debit' && next < 0

  const adjust = useApiMutation({
    mutationFn: () => unwrap(api.post(`/admin/users/${user.id}/wallet/adjust`, { amount: mode === 'credit' ? value : -value, reason })),
    invalidate: [['wallet', user.id], ['wallet-transactions'], ['users']],
    success: () =>
      mode === 'credit'
        ? t('Added {amount} to {name}’s wallet', { amount: money(value), name: user.full_name })
        : t('Removed {amount} from {name}’s wallet', { amount: money(value), name: user.full_name }),
    onSuccess: () => {
      setAmount('')
      setReason('')
    },
  })

  const submitLabel =
    mode === 'credit'
      ? value
        ? t('Add {amount}', { amount: money(value) })
        : t('Add money')
      : value
        ? t('Remove {amount}', { amount: money(value) })
        : t('Remove money')

  return (
    <form
      className="space-y-4 rounded-2xl border border-line bg-surface-2/50 p-4"
      onSubmit={(e) => {
        e.preventDefault()
        adjust.mutate()
      }}
    >
      <div className="flex items-center gap-2 text-sm font-semibold text-fg">
        <Scale className="size-4 text-muted" /> {t('Adjust balance')}
      </div>
      <Segmented
        value={mode}
        onChange={setMode}
        layoutId="adjust-mode"
        options={[
          { value: 'credit', label: <span className="inline-flex items-center gap-1.5"><Plus className="size-3.5" /> {t('Add money')}</span> },
          { value: 'debit', label: <span className="inline-flex items-center gap-1.5"><Minus className="size-3.5" /> {t('Remove money')}</span> },
        ]}
      />
      <Input label={t('Amount (USD)')} type="number" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} error={adjust.errors.amount} placeholder="0.00" />
      <Textarea
        label={t('Reason')}
        rows={2}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={adjust.errors.reason}
        placeholder={t('Why? Kept in the audit trail with your name.')}
      />

      <AnimatePresence>
        {value > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className={cn('flex items-center justify-between rounded-xl px-3 py-2.5 text-sm', tooMuch ? 'bg-bad-soft text-bad' : 'bg-surface')}>
              <span className="text-muted">{t('New balance')}</span>
              <span className="font-display font-semibold">
                {money(balance)} <span className="inline-block rtl:-scale-x-100">→</span> <Odometer value={next} format={fmtMoney} />
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Button type="submit" className="w-full" loading={adjust.isPending} disabled={!value || !reason.trim() || tooMuch}>
        {submitLabel}
      </Button>
    </form>
  )
}

/** One wallet transaction: direction arrow, what it was, who did it, balance after. */
export function TxLine({ tx, showUser = false }) {
  const t = useT()
  const credit = tx.direction !== 'debit'
  return (
    <div className="flex items-center gap-3">
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', credit ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad')}>
        {credit ? <ArrowDownLeft className="rtl:-scale-x-100 size-4" /> : <ArrowUpRight className="rtl:-scale-x-100 size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <span className="truncate text-sm font-semibold text-fg">
            {showUser && tx.wallet?.user ? `${tx.wallet.user.full_name} · ` : ''}
            {TX_TYPE[tx.type] ? t(TX_TYPE[tx.type]) : tx.type}
          </span>
          <span className={cn('shrink-0 font-display text-sm font-semibold tabular', credit ? 'text-ok' : 'text-fg')}>
            {credit ? '+' : '−'}
            {money(tx.amount)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3 text-xs text-muted">
          <span className="truncate">
            {tx.description || tx.reference || '—'}
            {tx.performer && <> · {t('by {name}', { name: tx.performer.full_name })}</>}
          </span>
          <span className="shrink-0 tabular">{t('bal. {amount}', { amount: money(tx.balance_after) })}</span>
        </div>
        <div className="text-[11px] text-muted/80">{dateTime(tx.created_at)}</div>
      </div>
    </div>
  )
}
