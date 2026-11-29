import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { useT } from '../i18n'

/**
 * Sign-in success moment: a circle of light bursts out of the button, a bolt
 * "charges" from 0 to 100 %, then `onDone` opens the dashboard.
 */
export function ChargeTransition({ origin, onDone }) {
  const t = useT()
  useEffect(() => {
    const t = setTimeout(onDone, 1350)
    return () => clearTimeout(t)
  }, [onDone])

  const x = origin?.x ?? window.innerWidth / 2
  const y = origin?.y ?? window.innerHeight / 2
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))

  return createPortal(
    <motion.div
      className="fixed inset-0 z-[90] grid place-items-center bg-bg"
      initial={{ clipPath: `circle(0px at ${x}px ${y}px)` }}
      animate={{ clipPath: `circle(${radius + 20}px at ${x}px ${y}px)` }}
      transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
      role="status"
      aria-live="polite"
    >
      <div className="aurora" />
      <div className="relative flex flex-col items-center gap-5">
        <svg viewBox="0 0 32 40" className="h-20 w-16 overflow-visible">
          <defs>
            <clipPath id="bolt-clip">
              <path d="M19.5 1 6 22h8.5L12 39 27 16h-8.5L19.5 1Z" />
            </clipPath>
            <linearGradient id="bolt-fill" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="var(--volt)" />
              <stop offset="100%" stopColor="var(--surge)" />
            </linearGradient>
          </defs>
          <path d="M19.5 1 6 22h8.5L12 39 27 16h-8.5L19.5 1Z" fill="var(--surface-3)" />
          <g clipPath="url(#bolt-clip)">
            <motion.rect
              x="0"
              width="32"
              height="40"
              fill="url(#bolt-fill)"
              initial={{ y: 40 }}
              animate={{ y: 0 }}
              transition={{ delay: 0.35, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            />
          </g>
          <motion.path
            d="M19.5 1 6 22h8.5L12 39 27 16h-8.5L19.5 1Z"
            fill="none"
            stroke="var(--volt)"
            strokeWidth="1.2"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 1 }}
            animate={{ pathLength: 1, opacity: [1, 1, 0] }}
            transition={{ delay: 0.3, duration: 0.9 }}
          />
          <motion.circle
            cx="16"
            cy="20"
            r="18"
            fill="none"
            stroke="var(--volt)"
            strokeWidth="1"
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: [0.6, 1.9], opacity: [0, 0.7, 0] }}
            transition={{ delay: 1, duration: 0.6, ease: 'easeOut' }}
            style={{ transformOrigin: '16px 20px' }}
          />
        </svg>
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
          className="font-display text-lg font-semibold tracking-tight text-fg"
        >
          {t('Opening your control center')}
        </motion.p>
      </div>
    </motion.div>,
    document.body,
  )
}
