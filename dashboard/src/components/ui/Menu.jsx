import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { MoreHorizontal } from 'lucide-react'
import { FloatingLayer, floatingStyle, useAnchorPosition } from './Floating'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

/**
 * Row-actions menu (⋯). items: [{ label, icon, onClick, tone: 'danger', disabled, hidden }]
 * Opens in the top layer, so cards and photo headers with overflow: hidden never clip it.
 * Keyboard: Enter/Space opens, arrows move, Escape closes and returns focus.
 */
export function Menu({ items, label, align = 'end', trigger }) {
  const t = useT()
  const visible = items.filter((i) => !i.hidden)
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const buttonRef = useRef(null)
  const menuRef = useRef(null)
  const pos = useAnchorPosition(buttonRef, open, { align, estimatedHeight: 48 + visible.length * 40 })

  useEffect(() => {
    if (!open) return
    const onDown = (e) => !ref.current?.contains(e.target) && !menuRef.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const list = [...(menuRef.current?.querySelectorAll('[role=menuitem]:not([disabled])') ?? [])]
        const i = list.indexOf(document.activeElement)
        const next = e.key === 'ArrowDown' ? (i + 1) % list.length : (i - 1 + list.length) % list.length
        list[next]?.focus()
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    const t = setTimeout(() => menuRef.current?.querySelector('[role=menuitem]:not([disabled])')?.focus(), 30)
    return () => {
      clearTimeout(t)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!visible.length) return null

  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.preventDefault()
          setOpen((o) => !o)
        }}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label ?? t('More actions')}
        className={cn(
          'grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-3 hover:text-fg',
          open && 'bg-surface-3 text-fg',
        )}
      >
        {trigger ?? <MoreHorizontal className="size-4" />}
      </button>
      <FloatingLayer>
        <AnimatePresence>
          {open && (
            <motion.div
              ref={menuRef}
              role="menu"
              style={floatingStyle(pos)}
              initial={{ opacity: 0, scale: 0.94, y: pos?.up ? 6 : -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: pos?.up ? 4 : -4 }}
              transition={{ type: 'spring', stiffness: 520, damping: 34 }}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                'min-w-52 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.5)]',
                pos?.up ? (align === 'end' ? 'origin-bottom-right' : 'origin-bottom-left') : align === 'end' ? 'origin-top-right' : 'origin-top-left',
              )}
            >
              {visible.map((item, i) => {
                const Icon = item.icon
                return (
                  <motion.button
                    key={item.label}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    initial={{ opacity: 0, x: -4 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.025 }}
                    onClick={(e) => {
                      e.preventDefault()
                      setOpen(false)
                      item.onClick?.()
                    }}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-start text-sm font-medium outline-none transition-colors disabled:pointer-events-none disabled:opacity-40',
                      item.tone === 'danger' ? 'text-bad hover:bg-bad-soft focus:bg-bad-soft' : 'text-fg hover:bg-surface-2 focus:bg-surface-2',
                    )}
                  >
                    {Icon && <Icon className="size-4 shrink-0 opacity-80" />}
                    {item.label}
                  </motion.button>
                )
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </FloatingLayer>
    </div>
  )
}
