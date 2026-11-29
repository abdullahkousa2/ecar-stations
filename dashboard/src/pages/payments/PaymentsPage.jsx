import { useEffect, useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CircleDollarSign, Clock, CreditCard, RotateCcw, X } from 'lucide-react'
import { PageHero, HeroChip } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { StatusBadge } from '../../components/ui/Badge'
import { Select, Segmented } from '../../components/ui/Field'
import { DataTable } from '../../components/ui/DataTable'
import { Pagination } from '../../components/ui/Pagination'
import { EmptyState } from '../../components/EmptyState'
import { ErrorState } from '../../components/ErrorState'
import { Odometer } from '../../components/Odometer'
import { Avatar } from '../../components/Avatar'
import { PaymentSheet } from './PaymentSheet'
import { api, unwrap } from '../../lib/api'
import { useDashboard } from '../../lib/queries'
import { photos } from '../../lib/photos'
import { METHOD, PAYMENT_TYPE } from '../../lib/payments'
import { dateTime, money } from '../../lib/format'
import { useT } from '../../i18n'

const STATUSES = [
  { value: '', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'paid', label: 'Paid' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'failed', label: 'Failed' },
]
const fmtMoney = (v) => money(v)

const useStatusCount = (status) =>
  useQuery({
    queryKey: ['payments', 'count', status],
    queryFn: () => unwrap(api.get('/admin/payments', { params: { status } })).then((d) => d.payments.total),
  })

export default function PaymentsPage() {
  const t = useT()
  const dashboard = useDashboard()
  const pending = useStatusCount('pending')
  const refunded = useStatusCount('refunded')
  const [filters, setFilters] = useState({ status: '', method: '', type: '', from: '', to: '' })
  const [page, setPage] = useState(1)
  const [openId, setOpenId] = useState(null)
  const set = (k, v) => setFilters((f) => ({ ...f, [k]: v }))
  const hasFilters = Object.values(filters).some(Boolean)
  useEffect(() => setPage(1), [filters])

  const payments = useQuery({
    queryKey: ['payments', 'list', filters, page],
    queryFn: () =>
      unwrap(api.get('/admin/payments', { params: Object.fromEntries(Object.entries({ ...filters, page }).filter(([, v]) => v !== '')) })).then(
        (d) => d.payments,
      ),
    placeholderData: keepPreviousData,
  })

  const columns = [
    {
      key: 'id',
      header: t('Payment'),
      cell: (p) => (
        <div>
          <div className="font-display font-semibold text-fg">#{p.id}</div>
          <div className="text-xs text-muted">{t(PAYMENT_TYPE[p.type])}</div>
        </div>
      ),
    },
    {
      key: 'driver',
      header: t('Driver'),
      cell: (p) => (
        <div className="flex items-center gap-3">
          <Avatar name={p.user?.full_name} size={30} />
          <div className="max-w-[180px] truncate font-medium text-fg">{p.user?.full_name ?? '—'}</div>
        </div>
      ),
    },
    {
      key: 'method',
      header: t('Method'),
      cell: (p) => {
        const m = METHOD[p.method]
        return m ? (
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-fg">
            <m.icon className="size-4 text-muted" /> {t(m.label)}
          </span>
        ) : (
          <span className="text-xs text-muted">{t('Not chosen')}</span>
        )
      },
    },
    { key: 'amount', header: t('Amount'), align: 'right', cell: (p) => <span className="font-display font-semibold text-fg tabular">{money(p.amount)}</span> },
    { key: 'status', header: t('Status'), cell: (p) => <StatusBadge status={p.status} /> },
    { key: 'when', header: t('Date'), cell: (p) => <span className="text-xs whitespace-nowrap text-muted">{dateTime(p.paid_at ?? p.created_at)}</span> },
  ]

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.chargers}
        position="55% 50%"
        eyebrow={t('Finance')}
        title={t('Payments')}
        description={t(
          'Session payments and wallet top-ups. Confirm cash collected at the station, or refund a paid session — card refunds go back through Stripe, the rest to the driver’s wallet.',
        )}
        stats={
          <>
            {dashboard.data && (
              <HeroChip icon={CircleDollarSign} value={<Odometer value={dashboard.data.stats.total_revenue} format={fmtMoney} />} label={t('collected')} />
            )}
            <HeroChip icon={Clock} value={pending.data ?? '—'} label={t('awaiting payment')} />
            <HeroChip icon={RotateCcw} value={refunded.data ?? '—'} label={t('refunded')} />
          </>
        }
      />

      <Card spotlight={false}>
        <div className="flex flex-col gap-3 border-b border-line p-4 xl:flex-row xl:items-center">
          <Segmented
            value={filters.status}
            onChange={(v) => set('status', v)}
            options={STATUSES.map((o) => ({ ...o, label: t(o.label) }))}
            size="sm"
            layoutId="payment-status"
            className="xl:w-[420px]"
          />
          <Select value={filters.method} onChange={(e) => set('method', e.target.value)} className="xl:w-44" aria-label={t('Method')}>
            <option value="">{t('Any method')}</option>
            {Object.entries(METHOD).map(([value, m]) => (
              <option key={value} value={value}>
                {t(m.label)}
              </option>
            ))}
          </Select>
          <Select value={filters.type} onChange={(e) => set('type', e.target.value)} className="xl:w-48" aria-label={t('Type')}>
            <option value="">{t('Any type')}</option>
            {Object.entries(PAYMENT_TYPE).map(([value, label]) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
          </Select>
          <div className="flex items-center gap-2">
            <input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set('from', e.target.value)} aria-label={t('From')} className="h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-fg outline-none focus:border-volt" />
            <span className="text-muted">–</span>
            <input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set('to', e.target.value)} aria-label={t('To')} className="h-10 rounded-xl border border-line-strong bg-surface px-3 text-sm text-fg outline-none focus:border-volt" />
          </div>
          {hasFilters && (
            <button onClick={() => setFilters({ status: '', method: '', type: '', from: '', to: '' })} className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-fg xl:ms-auto">
              <X className="size-4" /> {t('Clear')}
            </button>
          )}
        </div>
        {payments.isError && !payments.data ? (
          <ErrorState error={payments.error} onRetry={() => payments.refetch()} />
        ) : (
          <DataTable
            columns={columns}
            rows={payments.data?.data}
            loading={payments.isLoading}
            dim={payments.isPlaceholderData}
            onRowClick={(p) => setOpenId(p.id)}
            empty={<EmptyState icon={CreditCard} title={t('No payments match')} description={t('Try another filter.')} />}
            mobile={(p) => (
              <div className="flex items-center gap-3">
                <Avatar name={p.user?.full_name} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-fg">{p.user?.full_name}</div>
                  <div className="truncate text-xs text-muted">
                    #{p.id} · {t(PAYMENT_TYPE[p.type])} · {dateTime(p.paid_at ?? p.created_at)}
                  </div>
                </div>
                <div className="text-end">
                  <div className="font-display font-semibold text-fg">{money(p.amount)}</div>
                  <StatusBadge status={p.status} />
                </div>
              </div>
            )}
          />
        )}
        <div className="border-t border-line px-5 py-3">
          <Pagination meta={payments.data} onPage={setPage} />
        </div>
      </Card>

      <PaymentSheet id={openId} onClose={() => setOpenId(null)} />
    </div>
  )
}
