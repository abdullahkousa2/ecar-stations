import { forwardRef, useId } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronDown } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useI18n, useT } from '../../i18n'

/** Label + control + animated error/hint, for controls other than <Input>. */
export function Field({ label, error, hint, htmlFor, className, children, optional }) {
  const t = useT()
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="flex items-baseline justify-between text-[13px] font-semibold text-fg">
          {label}
          {optional && <span className="text-xs font-medium text-muted">{t('Optional')}</span>}
        </label>
      )}
      {children}
      <AnimatePresence initial={false}>
        {(error || hint) && (
          <motion.p
            key={error || hint}
            id={htmlFor ? `${htmlFor}-msg` : undefined}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className={cn('text-xs', error ? 'text-bad' : 'text-muted')}
          >
            {error || hint}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

const controlClass = (error) =>
  cn(
    'w-full rounded-xl border bg-surface px-3.5 text-sm text-fg outline-none transition-colors placeholder:text-muted/70',
    'focus:border-volt focus:ring-4 focus:ring-volt-soft disabled:opacity-60',
    error ? 'border-bad' : 'border-line-strong',
  )

export const Select = forwardRef(function Select({ label, error, hint, className, children, id, optional, ...props }, ref) {
  const autoId = useId()
  const selectId = id || autoId
  return (
    <Field label={label} error={error} hint={hint} htmlFor={selectId} className={className} optional={optional}>
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={!!error}
          aria-describedby={error || hint ? `${selectId}-msg` : undefined}
          className={cn(controlClass(error), 'h-11 cursor-pointer appearance-none pe-10')}
          {...props}
        >
          {children}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 end-3 size-4 -translate-y-1/2 text-muted" />
      </div>
    </Field>
  )
})

export const Textarea = forwardRef(function Textarea({ label, error, hint, className, id, rows = 4, optional, ...props }, ref) {
  const autoId = useId()
  const areaId = id || autoId
  return (
    <Field label={label} error={error} hint={hint} htmlFor={areaId} className={className} optional={optional}>
      <textarea
        ref={ref}
        id={areaId}
        rows={rows}
        aria-invalid={!!error}
        aria-describedby={error || hint ? `${areaId}-msg` : undefined}
        className={cn(controlClass(error), 'resize-y py-3 leading-relaxed')}
        {...props}
      />
    </Field>
  )
})

/** Pill switcher (e.g. status). options: [{ value, label, tone? }] */
export function Segmented({ value, onChange, options, label, error, size = 'md', layoutId, className }) {
  const autoId = useId()
  const pillId = layoutId ?? `seg-${autoId}`
  return (
    <Field label={label} error={error} className={className}>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1 rounded-xl border border-line bg-surface-2 p-1">
        {options.map((o) => {
          const active = o.value === value
          return (
            <button
              key={String(o.value)}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.value)}
              className={cn(
                'relative flex-1 rounded-lg font-semibold whitespace-nowrap transition-colors',
                size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]',
                active ? 'text-fg' : 'text-muted hover:text-fg',
              )}
            >
              {active && (
                <motion.span
                  layoutId={pillId}
                  className="absolute inset-0 rounded-lg bg-surface shadow-card ring-1 ring-line"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                />
              )}
              <span className="relative inline-flex items-center justify-center gap-1.5">
                {o.dot && <span className="size-1.5 rounded-full" style={{ background: o.dot }} />}
                {o.label}
              </span>
            </button>
          )
        })}
      </div>
    </Field>
  )
}

/** On/off switch with a label and optional description. */
export function Switch({ checked, onChange, label, description, disabled }) {
  const id = useId()
  const { rtl } = useI18n()
  return (
    <label htmlFor={id} className={cn('flex cursor-pointer items-start gap-3', disabled && 'cursor-not-allowed opacity-50')}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors',
          checked ? 'border-transparent bg-volt' : 'border-line-strong bg-surface-3',
        )}
      >
        <motion.span
          className={cn('absolute top-0.5 start-0.5 size-[18px] rounded-full shadow', checked ? 'bg-primary-fg' : 'bg-surface')}
          animate={{ x: checked ? (rtl ? -20 : 20) : 0 }}
          transition={{ type: 'spring', stiffness: 600, damping: 32 }}
        />
      </button>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-fg">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-muted">{description}</span>}
      </span>
    </label>
  )
}
