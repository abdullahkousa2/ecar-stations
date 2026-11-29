import { cn } from '../../lib/cn'
import { titleCase } from '../../lib/format'
import { useT } from '../../i18n'

const tones = {
  neutral: 'bg-surface-2 text-muted border-line',
  volt: 'bg-volt-soft text-volt-strong border-transparent dark:text-volt',
  ok: 'bg-ok-soft text-ok border-transparent',
  warn: 'bg-warn-soft text-warn border-transparent',
  bad: 'bg-bad-soft text-bad border-transparent',
  info: 'bg-info-soft text-info border-transparent',
}

// One place that decides which colour every backend status gets.
const statusTone = {
  active: 'volt',
  available: 'ok',
  busy: 'volt',
  charging: 'volt',
  charging_completed: 'info',
  completed: 'ok',
  confirmed: 'info',
  paid: 'ok',
  open: 'warn',
  in_progress: 'info',
  resolved: 'ok',
  closed: 'neutral',
  pending: 'warn',
  reserved: 'info',
  maintenance: 'warn',
  out_of_service: 'bad',
  inactive: 'neutral',
  suspended: 'bad',
  deleted: 'neutral',
  cancelled: 'neutral',
  expired: 'neutral',
  failed: 'bad',
  refunded: 'info',
  stopped: 'neutral',
}

export function Badge({ tone = 'neutral', dot = false, pulse = false, className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        tones[tone],
        className,
      )}
    >
      {dot && (
        <span className="relative flex size-1.5">
          {pulse && <span className="absolute inset-0 animate-ping rounded-full bg-current opacity-60" />}
          <span className="relative size-1.5 rounded-full bg-current" />
        </span>
      )}
      {children}
    </span>
  )
}

export function StatusBadge({ status }) {
  const t = useT()
  if (!status) return <Badge>—</Badge>
  const tone = statusTone[status] ?? 'neutral'
  return (
    <Badge tone={tone} dot pulse={status === 'active' || status === 'charging'}>
      {t(titleCase(status))}
    </Badge>
  )
}
