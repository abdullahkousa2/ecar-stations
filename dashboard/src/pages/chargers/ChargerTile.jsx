import { useState } from 'react'
import { motion } from 'motion/react'
import { CarFront, CheckCheck, MapPin, Pencil, Trash2, TriangleAlert } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Menu } from '../../components/ui/Menu'
import { Button } from '../../components/ui/Button'
import { ConnectorGlyph } from '../../components/ConnectorGlyph'
import { useSpotlight } from '../../motion/interactive'
import { CHARGER_STATUS, isChargerInUse } from '../../lib/chargers'
import { useAuth } from '../../providers/AuthProvider'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]

/**
 * One charger as a card: code, power, AC/DC, plug and live status.
 * `onAction(kind, charger)` → 'edit' | 'depart' | 'issue' | 'delete'.
 */
export function ChargerTile({ charger, onAction, showStation = false }) {
  const t = useT()
  const { can } = useAuth()
  const [hover, setHover] = useState(false)
  const spotlight = useSpotlight()
  const meta = CHARGER_STATUS[charger.status] ?? { label: charger.status, tone: 'neutral' }
  const dc = charger.charging_type?.current === 'DC'
  const inUse = isChargerInUse(charger.status)
  const canUpdate = can('chargers.update')

  return (
    <motion.div
      layout
      variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease } } }}
      onPointerMove={spotlight}
      onHoverStart={() => setHover(true)}
      onHoverEnd={() => setHover(false)}
      whileHover={{ y: -3 }}
      className={cn(
        'spotlight relative flex flex-col overflow-hidden rounded-2xl border bg-surface p-4 shadow-card transition-colors',
        charger.status === 'charging_completed' ? 'border-info/40' : 'border-line hover:border-line-strong',
      )}
    >
      {/* live strip along the top edge */}
      <StatusStrip status={charger.status} />

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-display text-[15px] font-semibold tracking-tight text-fg">{charger.code}</div>
          {showStation && charger.station && (
            <div className="mt-0.5 flex items-center gap-1 text-xs text-muted">
              <MapPin className="size-3 shrink-0" />
              <span className="truncate">{charger.station.name}</span>
            </div>
          )}
        </div>
        <Menu
          label={t('Actions for {name}', { name: charger.code })}
          items={[
            { label: t('Edit charger'), icon: Pencil, onClick: () => onAction('edit', charger), hidden: !canUpdate, disabled: inUse },
            {
              label: t('Confirm departure'),
              icon: CarFront,
              onClick: () => onAction('depart', charger),
              hidden: !canUpdate || charger.status !== 'charging_completed',
            },
            { label: t('Report an issue'), icon: TriangleAlert, onClick: () => onAction('issue', charger), hidden: !canUpdate },
            { label: t('Delete charger'), icon: Trash2, tone: 'danger', onClick: () => onAction('delete', charger), hidden: !can('chargers.delete') },
          ]}
        />
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-1">
            <span className="font-display text-[34px] leading-none font-semibold tracking-tight text-fg tabular">
              {Number(charger.power_kw)}
            </span>
            <span className="text-sm font-semibold text-muted">kW</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'rounded-md px-1.5 py-0.5 text-[11px] font-bold tracking-wide',
                dc ? 'bg-surge-soft text-surge' : 'bg-volt-soft text-volt-strong dark:text-volt',
              )}
            >
              {charger.charging_type?.current ?? '—'}
            </span>
            <span className="text-xs text-muted">{charger.connector?.name}</span>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface-2 p-1.5 text-muted">
          <ConnectorGlyph name={charger.connector?.name} size={40} animate={hover || charger.status === 'busy'} />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
        <Badge tone={meta.tone} dot pulse={charger.status === 'busy'}>
          {t(meta.label)}
        </Badge>
        {charger.status === 'charging_completed' && canUpdate ? (
          <Button size="sm" variant="secondary" onClick={() => onAction('depart', charger)}>
            <CheckCheck className="size-3.5" /> {t('Car left')}
          </Button>
        ) : (
          <span className="truncate text-[11px] text-muted">{t(meta.hint)}</span>
        )}
      </div>
    </motion.div>
  )
}

function StatusStrip({ status }) {
  if (status === 'busy') {
    return (
      <div className="absolute inset-x-0 top-0 h-[3px] overflow-hidden bg-volt/20">
        <motion.div
          className="h-full w-1/3 bg-gradient-to-r from-transparent via-volt to-transparent"
          animate={{ x: ['-100%', '300%'] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}
        />
      </div>
    )
  }
  const color = {
    available: 'bg-ok',
    reserved: 'bg-info',
    charging_completed: 'bg-info',
    maintenance: 'bg-[repeating-linear-gradient(135deg,var(--warn)_0_6px,transparent_6px_12px)]',
    out_of_service: 'bg-bad',
  }[status]
  return <div className={cn('absolute inset-x-0 top-0 h-[3px]', color ?? 'bg-line')} />
}
