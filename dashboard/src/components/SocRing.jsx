import { useEffect, useId } from 'react'
import { motion, useReducedMotion, useSpring, useTransform } from 'motion/react'
import { Odometer } from './Odometer'

const pct = (v) => `${Math.round(v)}`

/**
 * SOC = State of Charge (battery %). The live charging ring:
 *  - the arc springs to each new value the simulator reports,
 *  - while charging, a bright pulse of "current" runs along the filled arc into the battery,
 *  - a marker shows the target SOC where the session will auto-stop.
 */
export function SocRing({ value = 0, target = 80, size = 132, stroke = 10, charging = false, label = 'SOC' }) {
  const id = useId().replace(/:/g, '')
  const reduce = useReducedMotion()
  const soc = Math.max(0, Math.min(100, Number(value) || 0))
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const filled = (soc / 100) * circumference
  const seg = Math.min(circumference * 0.14, Math.max(filled - 4, 0))

  const spring = useSpring(0, { stiffness: 50, damping: 16 })
  useEffect(() => {
    spring.set(soc)
  }, [soc, spring])
  const dashOffset = useTransform(spring, (v) => circumference * (1 - v / 100))

  const angle = (Number(target) / 100) * 360 - 90
  const tick = {
    x: size / 2 + radius * Math.cos((angle * Math.PI) / 180),
    y: size / 2 + radius * Math.sin((angle * Math.PI) / 180),
  }

  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      {charging && (
        <motion.div
          className="absolute inset-3 rounded-full bg-volt/25 blur-2xl"
          animate={{ opacity: [0.3, 0.75, 0.3], scale: [0.9, 1.02, 0.9] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      <svg width={size} height={size} className="relative -rotate-90 overflow-visible">
        <defs>
          <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--surge)" />
            <stop offset="100%" stopColor="var(--volt)" />
          </linearGradient>
          <filter id={`f${id}`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* track with fine tick marks, like a gauge */}
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--track)"
          strokeWidth={stroke}
          strokeDasharray={`1 ${circumference / 40 - 1}`}
          opacity={0.9}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#g${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          style={{ strokeDashoffset: dashOffset }}
        />
        {/* current pulse travelling along the filled arc */}
        {charging && !reduce && seg > 2 && (
          <motion.circle
            key={Math.round(filled)}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#ffffff"
            strokeWidth={stroke * 0.55}
            strokeLinecap="round"
            filter={`url(#f${id})`}
            strokeDasharray={`${seg} ${circumference}`}
            initial={{ strokeDashoffset: 0, opacity: 0 }}
            animate={{ strokeDashoffset: [0, -(filled - seg)], opacity: [0, 0.9, 0.9, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: [0.4, 0, 0.6, 1], repeatDelay: 0.3 }}
          />
        )}
      </svg>
      <svg width={size} height={size} className="pointer-events-none absolute inset-0 overflow-visible">
        <circle cx={tick.x} cy={tick.y} r={stroke / 2.2} fill="var(--surface)" stroke="var(--fg)" strokeWidth={1.5} />
      </svg>
      <div className="absolute text-center">
        <div className="flex items-start justify-center font-display font-semibold tracking-tight text-fg" style={{ fontSize: size * 0.25 }}>
          <Odometer value={soc} format={pct} />
          <span className="mt-[0.12em] text-muted" style={{ fontSize: size * 0.11 }}>
            %
          </span>
        </div>
        <div className="mt-1 text-[10px] font-bold tracking-[0.14em] text-muted uppercase">
          {label} → {Number(target).toFixed(0)}%
        </div>
      </div>
    </div>
  )
}
