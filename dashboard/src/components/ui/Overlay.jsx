import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useI18n, useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]

// Open modals, newest last — only the top one reacts to Escape/Tab (a dialog can open over a sheet).
const modalStack = []

/** Focus trap + Escape + scroll lock + focus return, shared by Sheet and Dialog. */
function useModalBehaviour(open, onClose, panelRef) {
  // Keep the latest onClose without re-running the effect (callers often pass inline functions).
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement
    const panel = panelRef.current
    const focusables = () =>
      [...(panel?.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])') ?? [])]
    // Focus the first field (or the panel) once the enter animation has started.
    const t = setTimeout(() => {
      const first = panel?.querySelector('[data-autofocus]') ?? focusables().find((el) => el.tagName !== 'BUTTON') ?? panel
      first?.focus?.()
    }, 60)

    const token = {}
    modalStack.push(token)
    const onKey = (e) => {
      if (modalStack[modalStack.length - 1] !== token) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        closeRef.current()
      }
      if (e.key === 'Tab') {
        const list = focusables()
        if (!list.length) return
        const first = list[0]
        const last = list[list.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(t)
      modalStack.splice(modalStack.indexOf(token), 1)
      if (!modalStack.length) document.body.style.overflow = overflow
      document.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [open, panelRef])
}

/** Right-side panel for create/edit forms. */
export function Sheet({ open, onClose, title, description, children, footer, width = 520 }) {
  const { rtl } = useI18n()
  const off = rtl ? '-100%' : '100%' // slides in from the end edge (left in Arabic)
  const t = useT()
  const panelRef = useRef(null)
  const titleId = useId()
  useModalBehaviour(open, onClose, panelRef)

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className="absolute inset-y-0 end-0 flex w-full flex-col border-s border-line bg-surface shadow-[0_0_80px_-20px_rgba(0,0,0,0.6)] outline-none"
            style={{ maxWidth: width }}
            initial={{ x: off }}
            animate={{ x: 0 }}
            exit={{ x: off }}
            transition={{ duration: 0.45, ease }}
          >
            <header className="flex items-start gap-4 border-b border-line px-6 py-5">
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="font-display text-xl font-semibold tracking-tight text-fg">
                  {title}
                </h2>
                {description && <p className="mt-1 text-sm text-muted">{description}</p>}
              </div>
              <button onClick={onClose} className="rounded-lg p-1.5 text-muted transition-colors hover:bg-surface-2 hover:text-fg" aria-label={t('Close')}>
                <X className="size-5" />
              </button>
            </header>
            <motion.div
              className="flex-1 overflow-y-auto px-6 py-6"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15, duration: 0.4, ease }}
            >
              {children}
            </motion.div>
            {footer && <footer className="flex items-center justify-end gap-2 border-t border-line px-6 py-4">{footer}</footer>}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/** Centered dialog for confirmations and short forms. */
export function Dialog({ open, onClose, title, description, icon: Icon, tone = 'default', children, footer, className }) {
  const panelRef = useRef(null)
  const titleId = useId()
  useModalBehaviour(open, onClose, panelRef)

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75] grid place-items-center px-4">
          <motion.div
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={cn('relative w-full max-w-md rounded-2xl border border-line bg-surface p-6 shadow-[0_40px_120px_-30px_rgba(0,0,0,0.7)] outline-none', className)}
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          >
            <div className="flex gap-4">
              {Icon && (
                <motion.span
                  initial={{ scale: 0.5, rotate: -15 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 14, delay: 0.05 }}
                  className={cn(
                    'grid size-11 shrink-0 place-items-center rounded-xl',
                    tone === 'danger' ? 'bg-bad-soft text-bad' : 'bg-volt-soft text-volt-strong dark:text-volt',
                  )}
                >
                  <Icon className="size-5" />
                </motion.span>
              )}
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="font-display text-lg font-semibold tracking-tight text-fg">
                  {title}
                </h2>
                {description && <div className="mt-1 text-sm leading-relaxed text-muted">{description}</div>}
              </div>
            </div>
            {children && <div className="mt-5">{children}</div>}
            {footer && <div className="mt-6 flex flex-wrap items-center justify-end gap-2">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
