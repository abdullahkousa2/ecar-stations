import { useState } from 'react'
import { Banknote, CreditCard, Star, Wallet } from 'lucide-react'
import { Dialog } from '../components/ui/Overlay'
import { Button } from '../components/ui/Button'
import { Textarea } from '../components/ui/Field'
import { useApiMutation } from '../lib/mutations'
import { cn } from '../lib/cn'
import { money } from '../lib/format'
import { dpost } from './driverApi'
import { useWallet } from './queries'

/** Pay a finished session with the wallet or in cash (cash is confirmed by station staff). */
export function PayDialog({ session, onClose }) {
  const { data: wallet } = useWallet()
  const [method, setMethod] = useState('wallet')
  const cost = Number(session?.total_cost ?? 0)
  const balance = Number(wallet?.balance ?? 0)
  const short = balance < cost

  const pay = useApiMutation({
    mutationFn: () => dpost('/payments', { charging_session_id: session.id, method }),
    invalidate: [['driver']],
    success: (_, vars) => (method === 'cash' ? 'Cash payment recorded. Staff will confirm it at the station.' : 'Payment successful'),
    onSuccess: onClose,
  })

  const options = [
    { value: 'wallet', icon: Wallet, title: 'Wallet', note: `Balance ${money(balance)}`, disabled: short },
    { value: 'cash', icon: Banknote, title: 'Cash at the station', note: 'Staff confirm that you paid' },
  ]

  return (
    <Dialog
      open={!!session}
      onClose={onClose}
      icon={CreditCard}
      title="Pay for this session"
      description={`Amount due: ${money(cost)}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => pay.mutate()} loading={pay.isPending} disabled={method === 'wallet' && short}>
            {method === 'wallet' ? `Pay ${money(cost)} from wallet` : 'Pay in cash'}
          </Button>
        </>
      }
    >
      <div className="space-y-2.5">
        {options.map((o) => {
          const active = method === o.value
          return (
            <button
              key={o.value}
              type="button"
              disabled={o.disabled}
              onClick={() => setMethod(o.value)}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl border p-3.5 text-start transition-colors disabled:opacity-50',
                active ? 'border-volt bg-volt-soft' : 'border-line bg-surface-2/60 hover:border-line-strong',
              )}
            >
              <o.icon className="size-5 text-fg" />
              <span className="flex-1">
                <span className="block text-sm font-semibold text-fg">{o.title}</span>
                <span className="block text-xs text-muted">{o.disabled ? `${o.note}, not enough for this session` : o.note}</span>
              </span>
            </button>
          )
        })}
      </div>
    </Dialog>
  )
}

/** One review per completed session, 1 to 5 stars. */
export function ReviewDialog({ session, onClose }) {
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')

  const review = useApiMutation({
    mutationFn: () => dpost('/reviews', { charging_session_id: session.id, rating, comment: comment || undefined }),
    invalidate: [['driver']],
    success: 'Thanks for your review',
    onSuccess: () => {
      setComment('')
      onClose()
    },
  })

  return (
    <Dialog
      open={!!session}
      onClose={onClose}
      icon={Star}
      title="Rate this station"
      description={session?.station?.name}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Not now
          </Button>
          <Button onClick={() => review.mutate()} loading={review.isPending}>
            Send review
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex gap-1.5" role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} onClick={() => setRating(n)} aria-label={`${n} stars`}>
              <Star className={cn('size-8 transition-colors', n <= rating ? 'fill-warn text-warn' : 'text-faint')} />
            </button>
          ))}
        </div>
        <Textarea label="Comment (optional)" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} error={review.errors.comment} />
      </div>
    </Dialog>
  )
}
