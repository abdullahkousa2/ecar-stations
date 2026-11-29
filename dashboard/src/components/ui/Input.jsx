import { forwardRef, useId } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '../../lib/cn'

export const Input = forwardRef(function Input(
  { label, error, hint, icon: Icon, trailing, className, id, ...props },
  ref,
) {
  const autoId = useId()
  const inputId = id || autoId

  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={inputId} className="block text-[13px] font-semibold text-fg">
          {label}
        </label>
      )}
      <div
        className={cn(
          'group flex h-11 items-center gap-2.5 rounded-xl border bg-surface px-3.5 transition-colors',
          'focus-within:border-volt focus-within:ring-4 focus-within:ring-volt-soft',
          error ? 'border-bad' : 'border-line-strong',
        )}
      >
        {Icon && <Icon className="size-4 shrink-0 text-faint group-focus-within:text-volt" />}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={!!error}
          className="h-full w-full min-w-0 bg-transparent text-sm text-fg outline-none placeholder:text-muted/70"
          {...props}
        />
        {trailing}
      </div>
      <AnimatePresence initial={false}>
        {(error || hint) && (
          <motion.p
            key={error || hint}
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
})
