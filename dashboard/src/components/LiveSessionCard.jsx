import { Link } from 'react-router'
import { motion } from 'motion/react'
import { ArrowUpRight, Car, PlugZap, Timer } from 'lucide-react'
import { SocRing } from './SocRing'
import { Odometer } from './Odometer'
import { duration, money, number } from '../lib/format'
import { useT } from '../i18n'

const ease = [0.22, 1, 0.36, 1]
const fmtOne = (v) => number(v)
const fmtMoney = (v) => money(v)

/** Shown when no vehicle is charging. */
export function IdleState() {
  const t = useT()
  return (
    <div className="flex flex-col items-center gap-4 py-6 text-center sm:flex-row sm:text-start">
      <div className="relative grid size-16 shrink-0 place-items-center rounded-2xl border border-line bg-surface-2">
        <motion.span
          className="absolute inset-0 rounded-2xl border border-volt/40"
          animate={{ scale: [1, 1.25], opacity: [0.6, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
        />
        <motion.span animate={{ y: [0, -3, 0] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}>
          <PlugZap className="size-6 text-muted" />
        </motion.span>
      </div>
      <div>
        <p className="font-display text-base font-semibold text-fg">{t('All chargers are idle')}</p>
        <p className="mt-0.5 max-w-md text-sm text-muted">
          {t('When a driver starts a session it appears here with a live battery ring, power, energy and cost.')}
        </p>
      </div>
    </div>
  )
}

export function LiveSessionCard({ session: s, stale }) {
  const t = useT()
  const soc = Number(s.current_soc ?? s.start_soc ?? 0)
  const target = Number(s.target_soc ?? 80)
  const start = Number(s.start_soc ?? 0)
  const progress = target > start ? Math.max(0, Math.min(100, ((soc - start) / (target - start)) * 100)) : 100

  return (
    <motion.div
      variants={{ hidden: { opacity: 0, y: 18, filter: 'blur(4px)' }, show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, ease } } }}
      layout
      className="@container min-w-0"
    >
      <Link
        to={`/sessions/${s.id}`}
        className="spotlight group flex flex-col items-center gap-5 rounded-2xl border border-line bg-surface-2/60 p-4 transition-colors hover:border-line-strong @md:flex-row @md:items-center"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
          e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
        }}
      >
        <SocRing value={soc} target={target} size={120} stroke={9} charging={!stale} />
        <div className="w-full min-w-0 flex-1 space-y-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-fg">{s.user?.full_name ?? t('Driver')}</span>
              <ArrowUpRight className="rtl:-scale-x-100 size-3.5 shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              <Car className="size-3.5 shrink-0" />
              <span className="truncate">{s.vehicle ? `${s.vehicle.manufacturer} ${s.vehicle.model}` : t('Vehicle')}</span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              <PlugZap className="size-3.5 shrink-0" />
              <span className="truncate">
                {s.station?.name} · {s.charger?.code}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Metric label={t('Power')} unit="kW" value={Number(s.charging_power_kw)} format={fmtOne} />
            <Metric label={t('Energy')} unit="kWh" value={Number(s.energy_consumed_kwh)} format={fmtOne} />
            <Metric label={t('Cost')} value={Number(s.total_cost)} format={fmtMoney} />
          </div>
          <div className="flex items-center gap-2 text-[11px] font-medium text-muted">
            <Timer className="size-3 shrink-0" />
            <span className="shrink-0">{duration(s.duration_minutes)}</span>
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3">
              <motion.div
                className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-surge to-volt"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 1, ease }}
              >
                <motion.span
                  className="absolute inset-y-0 w-8 bg-gradient-to-r from-transparent via-white/70 to-transparent"
                  animate={{ x: ['-2rem', '12rem'] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }}
                />
              </motion.div>
            </div>
            <span className="shrink-0 tabular">{t('{percent}% to target', { percent: Math.round(progress) })}</span>
          </div>
        </div>
      </Link>
    </motion.div>
  )
}

function Metric({ label, value, unit, format }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface px-1.5 py-1.5">
      <div className="text-[10px] font-bold tracking-wide text-muted uppercase">{label}</div>
      <div className="truncate text-xs font-semibold text-fg">
        <Odometer value={value} format={format} />
        {unit && <span className="ms-0.5 font-medium text-muted">{unit}</span>}
      </div>
    </div>
  )
}

