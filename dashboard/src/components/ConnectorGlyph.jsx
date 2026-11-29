import { motion } from 'motion/react'
import { cn } from '../lib/cn'

/**
 * Simplified face of each plug standard, drawn from its real pin layout:
 *  - Type 2 (AC): flat-topped circle, 7 pins
 *  - CCS2 (DC): the Type 2 head plus two large DC pins underneath
 *  - CHAdeMO (DC): large round head, 2 big DC pins + small signal pins
 * Pins light up one by one when `animate` is set (hover on the card).
 */
export function ConnectorGlyph({ name = '', size = 72, animate = false, className }) {
  const kind = name.toLowerCase().includes('chademo') ? 'chademo' : name.toLowerCase().includes('ccs') ? 'ccs' : 'type2'
  const pin = (cx, cy, r, i) => (
    <motion.circle
      key={`${cx}-${cy}`}
      cx={cx}
      cy={cy}
      r={r}
      fill="var(--surface)"
      stroke="currentColor"
      strokeWidth={1.4}
      animate={animate ? { fill: ['var(--surface)', 'var(--volt)', 'var(--surface)'] } : { fill: 'var(--surface)' }}
      transition={animate ? { duration: 1.4, delay: i * 0.08, repeat: Infinity, repeatDelay: 0.6 } : { duration: 0.2 }}
    />
  )

  return (
    <svg viewBox="0 0 64 72" width={size} height={size * (72 / 64)} className={cn('text-fg', className)} aria-hidden>
      {kind === 'type2' && (
        <g>
          <path d="M8 26a24 24 0 0 0 48 0V18a6 6 0 0 0-6-6H14a6 6 0 0 0-6 6Z" fill="var(--surface-2)" stroke="currentColor" strokeWidth={2} />
          {[
            [22, 22, 4],
            [42, 22, 4],
            [16, 34, 5],
            [32, 34, 5],
            [48, 34, 5],
            [24, 46, 5],
            [40, 46, 5],
          ].map(([x, y, r], i) => pin(x, y, r, i))}
        </g>
      )}
      {kind === 'ccs' && (
        <g>
          <path d="M8 20a24 20 0 0 0 48 0v-6a5 5 0 0 0-5-5H13a5 5 0 0 0-5 5Z" fill="var(--surface-2)" stroke="currentColor" strokeWidth={2} />
          {[
            [22, 16, 3.2],
            [42, 16, 3.2],
            [17, 25, 3.6],
            [32, 25, 3.6],
            [47, 25, 3.6],
            [25, 34, 3.6],
            [39, 34, 3.6],
          ].map(([x, y, r], i) => pin(x, y, r, i))}
          <rect x="10" y="46" width="44" height="22" rx="11" fill="var(--surface-2)" stroke="currentColor" strokeWidth={2} />
          {pin(22, 57, 6.5, 7)}
          {pin(42, 57, 6.5, 8)}
        </g>
      )}
      {kind === 'chademo' && (
        <g>
          <circle cx="32" cy="36" r="28" fill="var(--surface-2)" stroke="currentColor" strokeWidth={2} />
          <circle cx="32" cy="36" r="21" fill="none" stroke="currentColor" strokeWidth={1} strokeDasharray="2 3" opacity={0.5} />
          {[
            [22, 36, 7],
            [42, 36, 7],
            [32, 22, 3],
            [24, 50, 3],
            [32, 52, 3],
            [40, 50, 3],
            [32, 44, 2.4],
          ].map(([x, y, r], i) => pin(x, y, r, i))}
        </g>
      )}
    </svg>
  )
}
