import { forwardRef } from 'react'
import { motion } from 'motion/react'
import { Loader2 } from 'lucide-react'
import { cn } from '../../lib/cn'

const variants = {
  primary:
    'shine bg-primary text-primary-fg hover:shadow-glow disabled:bg-surface-3 disabled:text-faint disabled:shadow-none',
  secondary: 'bg-surface-2 text-fg hover:bg-surface-3 border border-line disabled:opacity-50',
  ghost: 'text-muted hover:text-fg hover:bg-surface-2 disabled:opacity-50',
  danger: 'bg-bad text-primary-fg hover:opacity-90 disabled:opacity-50',
  outline: 'border border-line-strong text-fg hover:bg-surface-2 disabled:opacity-50',
}

const sizes = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-[15px] gap-2 rounded-xl',
  icon: 'h-9 w-9 rounded-xl',
}

/** Class list for links that should look like buttons (never nest <button> in <a>). */
export const buttonClass = ({ variant = 'primary', size = 'md', className } = {}) =>
  cn(
    'inline-flex shrink-0 items-center justify-center font-semibold transition-[background,box-shadow,opacity,color] duration-300 outline-none',
    'focus-visible:ring-2 focus-visible:ring-volt focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
    'disabled:pointer-events-none',
    variants[variant],
    sizes[size],
    className,
  )

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, className, children, disabled, ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      whileHover={disabled || loading ? undefined : { y: -1 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      disabled={disabled || loading}
      className={buttonClass({ variant, size, className })}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </motion.button>
  )
})
