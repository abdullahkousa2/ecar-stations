import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowUpRight, Wallet as WalletIcon } from 'lucide-react'
import { PageHeader } from '../../components/PageHeader'
import { Card } from '../../components/ui/Card'
import { Skeleton } from '../../components/ui/Skeleton'
import { EmptyState } from '../../components/EmptyState'
import { Odometer } from '../../components/Odometer'
import { cn } from '../../lib/cn'
import { dateTime, money, titleCase } from '../../lib/format'
import { dget } from '../driverApi'
import { useWallet } from '../queries'
import { Pager } from './History'

export default function Wallet() {
  const [page, setPage] = useState(1)
  const { data: wallet, isLoading } = useWallet()
  const { data: tx } = useQuery({
    queryKey: ['driver', 'wallet-transactions', page],
    queryFn: () => dget('/wallet/transactions', { page }).then((d) => d.transactions),
    placeholderData: (prev) => prev,
  })
  const list = tx?.data ?? []

  return (
    <div>
      <PageHeader eyebrow="Money" title="Wallet" description="Your balance is used to pay for charging sessions." />

      <Card className="mb-6 p-7">
        <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider text-faint uppercase">
          <WalletIcon className="size-3.5" /> Balance
        </div>
        {isLoading ? (
          <Skeleton className="mt-3 h-12 w-48" />
        ) : (
          <div className="mt-2 font-display text-5xl font-semibold tracking-tight text-fg">
            <Odometer value={Number(wallet?.balance ?? 0)} format={money} />
          </div>
        )}
        <p className="mt-4 max-w-xl text-sm text-muted">
          Top-ups come from a card payment (Stripe) or from station staff, who can add balance to your wallet. Every movement is recorded below.
        </p>
      </Card>

      <h3 className="mb-3 font-display text-base font-semibold text-fg">Transactions</h3>
      {!list.length ? (
        <Card>
          <EmptyState icon={WalletIcon} title="No transactions yet" description="Deposits, payments and refunds will appear here." />
        </Card>
      ) : (
        <div className="space-y-2.5">
          {list.map((t) => {
            const credit = t.direction ? t.direction === 'credit' : ['deposit', 'refund'].includes(t.type)
            return (
              <Card key={t.id} spotlight={false} className="flex items-center gap-4 p-4">
                <span className={cn('grid size-10 place-items-center rounded-xl', credit ? 'bg-ok-soft text-ok' : 'bg-surface-2 text-muted')}>
                  {credit ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-fg">{titleCase(t.type)}</div>
                  <div className="truncate text-xs text-muted">{t.description || t.reference || dateTime(t.created_at)}</div>
                </div>
                <div className="text-end">
                  <div className={cn('font-display font-semibold', credit ? 'text-ok' : 'text-fg')}>
                    {credit ? '+' : '-'}
                    {money(t.amount)}
                  </div>
                  <div className="text-xs text-faint">Balance {money(t.balance_after)}</div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      <Pager page={page} last={tx?.last_page} onPage={setPage} />
    </div>
  )
}
