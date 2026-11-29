import { motion } from 'motion/react'
import { cn } from '../../lib/cn'
import { useSpotlight } from '../../motion/interactive'

/**
 * Surface for every panel. `spotlight` (default on) lights the card and its
 * border where the cursor is; `interactive` adds a small lift on hover.
 */
export function Card({ className, children, interactive = false, spotlight = true, ...props }) {
  const onPointerMove = useSpotlight()
  return (
    <motion.div
      onPointerMove={spotlight ? onPointerMove : undefined}
      whileHover={interactive ? { y: -3 } : undefined}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className={cn('rounded-2xl border border-line bg-surface shadow-card', spotlight && 'spotlight', className)}
      {...props}
    >
      {children}
    </motion.div>
  )
}

export function CardHeader({ title, subtitle, action, className }) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 pt-5', className)}>
      <div className="min-w-0">
        <h3 className="font-display text-[15px] font-semibold tracking-tight text-fg">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}
