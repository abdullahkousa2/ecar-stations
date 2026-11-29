import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react'
import { motion } from 'motion/react'
import { Button } from './ui/Button'
import { errorMessage, isUnreachable } from '../lib/api'
import { relative } from '../lib/format'
import { cn } from '../lib/cn'
import { useT } from '../i18n'

/** Shown instead of data when a request failed and nothing is cached. */
export function ErrorState({ error, onRetry, retrying, className }) {
  const t = useT()
  const offline = isUnreachable(error)
  const Icon = offline ? WifiOff : AlertTriangle
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 16 }}
        className="mb-4 grid size-14 place-items-center rounded-2xl bg-bad-soft text-bad"
      >
        <Icon className="size-6" />
      </motion.div>
      <h3 className="font-display text-base font-semibold text-fg">{offline ? t('Can’t reach the server') : t('Couldn’t load this')}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-5" onClick={onRetry} loading={retrying}>
          {!retrying && <RefreshCw className="size-3.5" />} {t('Try again')}
        </Button>
      )}
    </div>
  )
}

/** Thin warning when a background refresh failed but older data is still on screen. */
export function StaleBanner({ updatedAt, onRetry }) {
  const t = useT()
  return (
    <div role="status" className="flex items-center gap-3 rounded-xl border border-warn/30 bg-warn-soft px-4 py-2.5 text-sm text-warn">
      <AlertTriangle className="size-4 shrink-0" />
      <span className="flex-1">{t('Couldn’t refresh — showing data from {when}.', { when: relative(updatedAt) })}</span>
      {onRetry && (
        <button onClick={onRetry} className="font-semibold underline-offset-2 hover:underline">
          {t('Retry')}
        </button>
      )}
    </div>
  )
}
