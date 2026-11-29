import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Calculator, Check, Minus, Pencil, Plus, Timer, Zap } from 'lucide-react'
import { PageHero } from '../../components/PageHero'
import { Card, CardHeader } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Skeleton } from '../../components/ui/Skeleton'
import { ErrorState } from '../../components/ErrorState'
import { Odometer } from '../../components/Odometer'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { photos } from '../../lib/photos'
import { duration, relative } from '../../lib/format'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
const fmtPrice = (v) => `$${Number(v).toFixed(2)}`
const fmtCost = (v) => `$${Number(v).toFixed(2)}`
const fmtInt = (v) => `${Math.round(v)}`

/** Renders a translated sentence, wrapping its **marked** part with `wrap`. */
const rich = (text, wrap) => text.split('**').map((part, i) => (i % 2 ? wrap(part, i) : part))

// Module-level copy stays English; it is translated where it is rendered.
const INFO = {
  AC: { title: 'AC charging', note: 'Wall-box speeds, 7–22 kW. Cheaper; for longer stays.', tone: 'volt', kw: 11 },
  DC: { title: 'DC fast charging', note: 'Direct current, 50–250 kW. Priced higher for speed.', tone: 'surge', kw: 150 },
}

export default function PricingPage() {
  const t = useT()
  const pricing = useQuery({
    queryKey: ['pricing'],
    queryFn: () => unwrap(api.get('/admin/pricing')).then((d) => d.pricing),
  })
  const rows = pricing.data ?? []
  const price = (current) => Number(rows.find((r) => r.current === current)?.price_per_kwh ?? 0)

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.sessions}
        position="50% 45%"
        eyebrow={t('Finance')}
        title={t('Pricing')}
        description={t(
          'What drivers pay per kWh. A new price applies to sessions that start after you save — sessions already running keep their price.',
        )}
      />

      {pricing.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-[260px] rounded-2xl" />
          <Skeleton className="h-[260px] rounded-2xl" />
        </div>
      ) : pricing.isError ? (
        <Card>
          <ErrorState error={pricing.error} onRetry={() => pricing.refetch()} retrying={pricing.isFetching} />
        </Card>
      ) : (
        <>
          <motion.div
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.1 } } }}
            className="grid gap-4 md:grid-cols-2"
          >
            {rows.map((row) => (
              <PriceCard key={row.id} row={row} />
            ))}
          </motion.div>
          <CostCalculator ac={price('AC')} dc={price('DC')} />
        </>
      )}
    </div>
  )
}

function PriceCard({ row }) {
  const t = useT()
  const { can } = useAuth()
  const info = INFO[row.current] ?? INFO.AC
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(Number(row.price_per_kwh))
  useEffect(() => setValue(Number(row.price_per_kwh)), [row.price_per_kwh])

  const save = useApiMutation({
    mutationFn: () => unwrap(api.patch(`/admin/pricing/${row.id}`, { price_per_kwh: value })),
    invalidate: [['pricing'], ['stations']],
    success: t('{title} is now {price} per kWh', { title: t(info.title), price: fmtPrice(value) }),
    onSuccess: () => setEditing(false),
  })
  const step = (d) => setValue((v) => Math.max(0.01, Math.round((Number(v) + d) * 100) / 100))
  const dc = row.current === 'DC'

  return (
    <motion.div variants={{ hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease } } }}>
      <Card className="relative h-full overflow-hidden p-6">
        <div className={cn('pointer-events-none absolute -top-24 -end-24 size-64 rounded-full blur-3xl', dc ? 'bg-surge/15' : 'bg-volt/15')} />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'grid size-10 place-items-center rounded-xl',
                  dc ? 'bg-surge-soft text-surge' : 'bg-volt-soft text-volt-strong dark:text-volt',
                )}
              >
                <Zap className="size-5" />
              </span>
              <h3 className="font-display text-lg font-semibold text-fg">{t(info.title)}</h3>
            </div>
            <p className="mt-2 max-w-xs text-sm text-muted">{t(info.note)}</p>
          </div>
          {can('pricing.update') && !editing && (
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="size-3.5" /> {t('Change')}
            </Button>
          )}
        </div>

        <div className="relative mt-8 flex items-end gap-2">
          <Odometer value={editing ? value : Number(row.price_per_kwh)} format={fmtPrice} className="font-display text-[64px] font-semibold tracking-tighter text-fg" />
          <span className="mb-2.5 text-base font-semibold text-muted">{t('per kWh')}</span>
        </div>
        <p className="relative mt-1 text-xs text-muted">{t('Last changed {when}', { when: relative(row.updated_at) })}</p>

        <AnimatePresence initial={false}>
          {editing && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease }}
              className="relative overflow-hidden"
            >
              <form
                className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-5"
                onSubmit={(e) => {
                  e.preventDefault()
                  save.mutate()
                }}
              >
                <div className="flex h-11 items-center rounded-xl border border-line-strong bg-surface focus-within:border-volt focus-within:ring-4 focus-within:ring-volt-soft">
                  <button type="button" onClick={() => step(-0.01)} className="grid h-full w-10 place-items-center text-muted hover:text-fg" aria-label={t('Lower by 1 cent')}>
                    <Minus className="size-4" />
                  </button>
                  <span className="text-sm font-semibold text-muted">$</span>
                  <input
                    type="number"
                    min="0.01"
                    max="100"
                    step="0.01"
                    value={value}
                    autoFocus
                    onChange={(e) => setValue(e.target.value)}
                    className="h-full w-20 bg-transparent text-center font-display text-lg font-semibold text-fg outline-none"
                    aria-label={t('{title} price per kWh', { title: t(info.title) })}
                  />
                  <button type="button" onClick={() => step(0.01)} className="grid h-full w-10 place-items-center text-muted hover:text-fg" aria-label={t('Raise by 1 cent')}>
                    <Plus className="size-4" />
                  </button>
                </div>
                <Button type="submit" loading={save.isPending} disabled={Number(value) === Number(row.price_per_kwh)}>
                  <Check className="size-4" /> {t('Save price')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setValue(Number(row.price_per_kwh))
                    setEditing(false)
                  }}
                >
                  {t('Cancel')}
                </Button>
                {save.errors.price_per_kwh && <p className="w-full text-xs text-bad">{save.errors.price_per_kwh}</p>}
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </motion.div>
  )
}

/**
 * Same maths as the charging simulator:
 *   cost = energy × price per kWh,   time = energy ÷ power.
 */
function CostCalculator({ ac, dc }) {
  const t = useT()
  const [kwh, setKwh] = useState(40)
  const rows = [
    { key: 'AC', label: 'AC · 11 kW', price: ac, kw: INFO.AC.kw },
    { key: 'DC', label: 'DC · 150 kW', price: dc, kw: INFO.DC.kw },
  ].map((r) => ({ ...r, cost: kwh * r.price, minutes: (kwh / r.kw) * 60 }))
  const maxCost = Math.max(...rows.map((r) => r.cost), 0.01)
  const maxMin = Math.max(...rows.map((r) => r.minutes), 1)

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Calculator className="size-4 text-muted" /> {t('What a session costs')}
          </span>
        }
        subtitle={t('Drag to pick how much energy a driver adds — cost and time use the simulator’s formulas.')}
      />
      <div className="grid gap-8 p-5 lg:grid-cols-[1fr_1.4fr] lg:items-center">
        <div>
          <div className="flex items-end gap-2">
            <Odometer value={kwh} format={fmtInt} className="font-display text-[56px] font-semibold tracking-tighter text-fg" />
            <span className="mb-2 text-base font-semibold text-muted">{t('kWh added')}</span>
          </div>
          <input
            type="range"
            min="5"
            max="100"
            step="1"
            value={kwh}
            onChange={(e) => setKwh(Number(e.target.value))}
            className="mt-4 w-full accent-[var(--volt)]"
            aria-label={t('Energy added in kWh')}
          />
          <div className="mt-1 flex justify-between text-[11px] text-muted">
            <span>{t('5 kWh · top-up')}</span>
            <span>{t('100 kWh · large battery, near empty')}</span>
          </div>
        </div>

        <div className="space-y-5">
          {rows.map((r) => (
            <div key={r.key}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-fg">{r.label}</span>
                <span className="font-display text-xl font-semibold text-fg">
                  <Odometer value={r.cost} format={fmtCost} />
                </span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface-3">
                <motion.div
                  className={cn('h-full rounded-full', r.key === 'DC' ? 'bg-gradient-to-r from-surge/70 to-surge' : 'bg-gradient-to-r from-volt/70 to-volt')}
                  animate={{ width: `${(r.cost / maxCost) * 100}%` }}
                  transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                />
              </div>
              <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                <Timer className="size-3.5" />
                <span>
                  {rich(t('about **{time}**', { time: duration(r.minutes) }), (part, i) => (
                    <b key={i} className="text-fg">
                      {part}
                    </b>
                  ))}
                </span>
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
                  <motion.div
                    className="h-full rounded-full bg-muted/50"
                    animate={{ width: `${(r.minutes / maxMin) * 100}%` }}
                    transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  )
}
