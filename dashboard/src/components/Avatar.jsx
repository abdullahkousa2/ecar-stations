import { initials } from '../lib/format'
import { cn } from '../lib/cn'

/** Stable hue per name so each person keeps "their" colour everywhere. */
const hue = (name = '') => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)

export function Avatar({ name, size = 36, className }) {
  const h = hue(name)
  return (
    <span
      aria-hidden
      className={cn('grid shrink-0 place-items-center rounded-full font-display font-bold text-white', className)}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(135deg, hsl(${h} 55% 42%), hsl(${(h + 40) % 360} 60% 30%))`,
        boxShadow: `0 0 0 2px var(--surface), 0 6px 16px -8px hsl(${h} 60% 40%)`,
      }}
    >
      {initials(name) || '?'}
    </span>
  )
}
