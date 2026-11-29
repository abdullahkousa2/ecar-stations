import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { Photo, PhotoCredit } from './Photo'
import { cn } from '../lib/cn'

const ease = [0.22, 1, 0.36, 1]

/**
 * Photo header used at the top of each section page: the photo drifts with the
 * cursor (parallax), the title slides up, and `stats` / `actions` sit on glass.
 * A dark fade behind the text keeps it readable; the photo switches to its daylight twin in light mode.
 */
export function PageHero({ photo, eyebrow, title, description, actions, stats, position = 'center', compact = false, className, children }) {
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 50, damping: 18 })
  const sy = useSpring(my, { stiffness: 50, damping: 18 })
  const px = useTransform(sx, (v) => v * -26)
  const py = useTransform(sy, (v) => v * -14)

  return (
    <motion.section
      // The photo sits under a dark fade, so the banner always uses the dark theme's white text.
      data-theme={photo ? 'dark' : undefined}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        mx.set((e.clientX - r.left) / r.width - 0.5)
        my.set((e.clientY - r.top) / r.height - 0.5)
      }}
      onPointerLeave={() => {
        mx.set(0)
        my.set(0)
      }}
      className={cn(
        'hero-surface hero-text relative isolate flex flex-col justify-end overflow-hidden rounded-3xl text-fg',
        compact ? 'min-h-[220px] sm:min-h-[270px]' : 'min-h-[300px] sm:min-h-[380px]',
        className,
      )}
    >
      {photo && (
        <motion.div className="absolute -inset-8 -z-10" style={{ x: px, y: py }}>
          <Photo photo={photo} position={position} eager />
        </motion.div>
      )}
      {photo && <div className="hero-scrim absolute inset-0 -z-10" />}

      <div className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          {eyebrow && <div className="text-[11px] font-bold tracking-[0.18em] text-fg/80 uppercase">{eyebrow}</div>}
          <h1 className="mt-2 overflow-hidden font-display text-[30px] leading-tight font-semibold tracking-tight text-fg sm:text-[38px]">
            <motion.span className="block" initial={{ y: '100%' }} animate={{ y: 0 }} transition={{ duration: 0.8, ease, delay: 0.1 }}>
              {title}
            </motion.span>
          </h1>
          {description && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.35, duration: 0.6 }}
              className="mt-2 text-[15px] leading-relaxed text-fg/90"
            >
              {description}
            </motion.p>
          )}
          {stats && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45, duration: 0.6, ease }}
              className="mt-5 flex flex-wrap gap-2.5"
            >
              {stats}
            </motion.div>
          )}
        </div>
        <div className="flex flex-col items-start gap-3 lg:items-end">
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
          {photo && <PhotoCredit photo={photo} className="text-fg/80" />}
        </div>
      </div>
      {children}
    </motion.section>
  )
}

/** Glass chip for PageHero stats. */
export function HeroChip({ icon: Icon, value, label }) {
  return (
    <motion.div whileHover={{ y: -2 }} className="hero-chip flex items-center gap-2.5 rounded-xl px-3.5 py-2 backdrop-blur-md">
      {Icon && <Icon className="size-4 text-volt" />}
      <span className="font-display text-lg leading-none font-semibold text-fg">{value}</span>
      <span className="text-xs font-medium text-fg/70">{label}</span>
    </motion.div>
  )
}
