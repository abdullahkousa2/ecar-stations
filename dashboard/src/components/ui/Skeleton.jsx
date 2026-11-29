import { cn } from '../../lib/cn'

export function Skeleton({ className }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg bg-surface-2',
        'before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.6s_infinite]',
        'before:bg-gradient-to-r before:from-transparent before:via-[color-mix(in_oklab,var(--fg)_6%,transparent)] before:to-transparent',
        className,
      )}
    />
  )
}
