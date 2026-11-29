import { cn } from '../lib/cn'
import { useT } from '../i18n'

/** `onDark` forces the lime tile — used on photos, where the theme colour may vanish. */
export function LogoMark({ className, onDark = false }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('size-8 shrink-0', className)} aria-hidden="true">
      <rect width="32" height="32" rx="9" className={onDark ? 'fill-[#c5f24c]' : 'fill-primary'} />
      <path d="M18.5 5 9 18h6l-1.5 9L23 14h-6l1.5-9Z" className={onDark ? 'fill-[#0a0f0c]' : 'fill-primary-fg'} />
    </svg>
  )
}

export function Logo({ className, light = false }) {
  const t = useT()
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <LogoMark onDark={light} />
      <div className="leading-none">
        <div className={cn('font-display text-[15px] font-bold tracking-tight', light ? 'text-white' : 'text-fg')}>
          ECar Stations
        </div>
        <div className={cn('mt-1 text-[10px] font-bold tracking-[0.18em] uppercase', light ? 'text-white/70' : 'text-muted')}>
          {t('Control Center')}
        </div>
      </div>
    </div>
  )
}
