import { useId } from 'react'
import { motion } from 'motion/react'
import { time } from '../../lib/format'
import { useT } from '../../i18n'

/** First-strong isolate: Arabic labels keep their own reading order inside the left-to-right chart. */
const iso = (text) => `\u2068${text}\u2069`

/**
 * State of Charge over time. The simulator charges at a constant power, so SOC
 * rises in a straight line from the start to the target:
 *   solid  = what has happened, dashed = projection to the auto-stop,
 *   pulsing dot = "now". For finished sessions the whole line is solid.
 */
export function SocTimeline({ startTime, endTime, startSoc, currentSoc, targetSoc, etaMs, nowMs, active }) {
  const t = useT()
  const id = useId().replace(/:/g, '')
  const W = 640
  const H = 240
  const pad = { l: 40, r: 20, t: 18, b: 30 }
  const iw = W - pad.l - pad.r
  const ih = H - pad.t - pad.b

  const t0 = new Date(startTime).getTime()
  const tEnd = active ? Math.max(etaMs ?? nowMs, nowMs + 1000) : new Date(endTime ?? nowMs).getTime()
  const span = Math.max(tEnd - t0, 60_000)
  const x = (t) => pad.l + ((t - t0) / span) * iw
  const y = (soc) => pad.t + (1 - soc / 100) * ih

  const tNow = active ? nowMs : tEnd
  const done = { x: x(tNow), y: y(currentSoc) }
  const solid = `M${x(t0)},${y(startSoc)} L${done.x},${done.y}`
  const area = `${solid} L${done.x},${y(0)} L${x(t0)},${y(0)} Z`
  const projection = active ? `M${done.x},${done.y} L${x(tEnd)},${y(targetSoc)}` : null

  const ticks = [0, 25, 50, 75, 100]
  const timeTicks = [t0, t0 + span / 2, tEnd]

  return (
    <svg dir="ltr" viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={t('Battery rose from {start}% to {current}%', { start: Math.round(startSoc), current: Math.round(currentSoc) })}>
      <defs>
        <linearGradient id={`a${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--volt)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--volt)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`l${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--surge)" />
          <stop offset="100%" stopColor="var(--volt)" />
        </linearGradient>
      </defs>

      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={pad.l} x2={W - pad.r} y1={y(tick)} y2={y(tick)} stroke="var(--line)" strokeDasharray="3 6" />
          <text x={pad.l - 8} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
            {tick}%
          </text>
        </g>
      ))}
      {timeTicks.map((tick, i) => (
        <text key={i} x={x(tick)} y={H - 8} textAnchor={i === 0 ? 'start' : i === 2 ? 'end' : 'middle'} fontSize="11" fill="var(--muted)">
          {i === 2 && active ? iso(t('ETA {time}', { time: time(tick) })) : time(tick)}
        </text>
      ))}

      {/* auto-stop target */}
      <line x1={pad.l} x2={W - pad.r} y1={y(targetSoc)} y2={y(targetSoc)} stroke="var(--volt)" strokeOpacity="0.5" strokeDasharray="6 5" />
      <text x={W - pad.r} y={y(targetSoc) - 6} textAnchor="end" fontSize="11" fontWeight="700" fill="var(--volt-strong)">
        {iso(t('Auto-stop {n}%', { n: Math.round(targetSoc) }))}
      </text>

      <motion.path d={area} fill={`url(#a${id})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }} />
      <motion.path
        d={solid}
        fill="none"
        stroke={`url(#l${id})`}
        strokeWidth="3"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
      />
      {projection && <path d={projection} fill="none" stroke="var(--volt)" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="4 6" strokeLinecap="round" />}

      {/* "now" marker */}
      <line x1={done.x} x2={done.x} y1={pad.t} y2={y(0)} stroke="var(--fg)" strokeOpacity="0.12" />
      {active && (
        <motion.circle
          cx={done.x}
          cy={done.y}
          r="6"
          fill="var(--volt)"
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          animate={{ scale: [1, 2.6], opacity: [0.5, 0] }}
          transition={{ duration: 1.6, repeat: Infinity }}
        />
      )}
      <circle cx={done.x} cy={done.y} r="5" fill="var(--volt)" stroke="var(--surface)" strokeWidth="2.5" />
    </svg>
  )
}
