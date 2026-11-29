import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowUpRight, Scale, Wallet, X } from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { Segmented } from '../../components/ui/Field'
import { DataTable } from '../../components/ui/DataTable'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Avatar } from '../../components/Avatar'
import { DriverSearch } from '../../components/DriverSearch'
import { TxLine, WalletSheet } from './WalletSheet'
import { api, unwrap } from '../../lib/api'
import { photos } from '../../lib/photos'
import { TX_TYPE } from '../../lib/payments'
import { dateTime, money } from '../../lib/format'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const TYPES = [{ value: '', label: 'All' }, ...Object.entries(TX_TYPE).map(([value, label]) => ({ value, label }))]

const useTypeCount = (type) =>
  useQuery({
    queryKey: ['wallet-transactions', 'count', type],
    queryFn: () => unwrap(api.get('/admin/wallet-transactions', { params: { type } })).then((d) => d.transactions.total),
  })

export default function WalletsPage() {
  const t = useT()
  const [type, setType] = useState('')
  const [driver, setDriver] = useState(null) // filter
  const [walletUser, setWalletUser] = useState(null) // open sheet
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [type, driver])

  const deposits = useTypeCount('deposit')
  const refunds = useTypeCount('refund')
  const adjustments = useTypeCount('adjustment')

  const txs = useQuery({
    queryKey: ['wallet-transactions', 'list', type, driver?.id, page],
    queryFn: () =>
      unwrap(api.get('/admin/wallet-transactions', { params: { type: type || undefined, user_id: driver?.id, page } })).then((d) => d.transactions),
    placeholderData: keepPreviousData,
  })

  const columns = [
    {
      key: 'who',
      header: t('Driver'),
      cell: (tx) => (
        <div className="flex items-center gap-3">
          <Avatar name={tx.wallet?.user?.full_name} size={32} />
          <div className="min-w-0">
            <div className="max-w-[180px] truncate font-medium text-fg">{tx.wallet?.user?.full_name ?? '—'}</div>
            <div className="text-xs text-muted">{tx.wallet?.user?.phone}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'type',
      header: t('Type'),
      cell: (tx) => (
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-fg">
          {tx.direction === 'debit' ? <ArrowUpRight className="rtl:-scale-x-100 size-3.5 text-bad" /> : <ArrowDownLeft className="rtl:-scale-x-100 size-3.5 text-ok" />}
          {TX_TYPE[tx.type] ? t(TX_TYPE[tx.type]) : tx.type}
        </span>
      ),
    },
    {
      key: 'note',
      header: t('Details'),
      cell: (tx) => (
        <div className="max-w-[280px]">
          <div className="truncate text-fg">{tx.description || tx.reference || '—'}</div>
          {tx.performer && <div className="text-xs text-muted">{t('by {name}', { name: tx.performer.full_name })}</div>}
        </div>
      ),
    },
    {
      key: 'amount',
      header: t('Amount'),
      align: 'right',
      cell: (tx) => (
        <span className={cn('font-display font-semibold whitespace-nowrap tabular', tx.direction === 'debit' ? 'text-fg' : 'text-ok')}>
          {tx.direction === 'debit' ? '−' : '+'}
          {money(tx.amount)}
        </span>
      ),
    },
    { key: 'balance', header: t('Balance after'), align: 'right', cell: (tx) => <span className="text-muted tabular">{money(tx.balance_after)}</span> },
    { key: 'when', header: t('When'), cell: (tx) => <span className="text-xs whitespace-nowrap text-muted">{dateTime(tx.created_at)}</span> },
  ]

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.sessions}
        position="50% 60%"
        eyebrow={t('Finance')}
        title={t('Wallet activity')}
        description={t('Every top-up, charging payment, refund and manual adjustment across drivers’ wallets. Adjustments record who made them and why.')}
        stats={
          <>
            <HeroChip icon={ArrowDownLeft} value={deposits.data ?? '—'} label={t('top-ups')} />
            <HeroChip icon={Wallet} value={refunds.data ?? '—'} label={t('refunds')} />
            <HeroChip icon={Scale} value={adjustments.data ?? '—'} label={t('adjustments')} />
          </>
        }
        actions={<DriverSearch dark onPick={setWalletUser} placeholder={t('Open a driver’s wallet…')} className="w-72" />}
      />

      <Card spotlight={false}>
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
          <Segmented
            value={type}
            onChange={setType}
            options={TYPES.map((o) => ({ ...o, label: t(o.label) }))}
            size="sm"
            layoutId="tx-type"
            className="lg:w-[520px]"
          />
          {driver ? (
            <span className="inline-flex h-10 items-center gap-2 rounded-xl border border-volt/50 bg-volt-soft px-3 text-sm font-semibold text-fg">
              <Avatar name={driver.full_name} size={22} /> {driver.full_name}
              <button onClick={() => setDriver(null)} className="rounded p-0.5 text-muted hover:text-fg" aria-label={t('Clear driver filter')}>
                <X className="size-4" />
              </button>
            </span>
          ) : (
            <DriverSearch onPick={setDriver} placeholder={t('Filter by driver…')} className="lg:w-64" />
          )}
        </div>
        {txs.isError && !txs.data ? (
          <ErrorState error={txs.error} onRetry={() => txs.refetch()} />
        ) : (
          <DataTable
            columns={columns}
            rows={txs.data?.data}
            loading={txs.isLoading}
            dim={txs.isPlaceholderData}
            onRowClick={(tx) => tx.wallet?.user && setWalletUser(tx.wallet.user)}
            empty={<EmptyState icon={Wallet} title={t('No wallet activity')} description={t('Try another type or driver.')} />}
            mobile={(tx) => <TxLine tx={tx} showUser />}
          />
        )}
        <div className="border-t border-line px-5 py-3">
          <Pagination meta={txs.data} onPage={setPage} />
        </div>
      </Card>

      <WalletSheet user={walletUser} onClose={() => setWalletUser(null)} />
    </div>
  )
}
