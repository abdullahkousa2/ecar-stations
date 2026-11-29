import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { CornerDownLeft, Languages, LogOut, Moon, Search, Sun } from 'lucide-react'
import { allNavItems } from '../app/navigation'
import { useAuth } from '../providers/AuthProvider'
import { useTheme } from '../providers/ThemeProvider'
import { cn } from '../lib/cn'
import { useI18n } from '../i18n'

/** Ctrl/⌘ + K: jump to any page or run an action from the keyboard. */
export function CommandPalette({ open, onClose }) {
  const navigate = useNavigate()
  const { can, logout } = useAuth()
  const { theme, toggle } = useTheme()
  const { t, lang, toggle: toggleLang } = useI18n()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef(null)
  const returnFocus = useRef(null)

  const commands = useMemo(() => {
    const pages = allNavItems
      .filter((item) => can(item.permission))
      .map((item) => ({ id: item.to, label: t(item.label), hint: t('Page'), icon: item.icon, run: () => navigate(item.to) }))
    return [
      ...pages,
      {
        id: 'theme',
        label: theme === 'dark' ? t('Switch to light theme') : t('Switch to dark theme'),
        hint: t('Action'),
        icon: theme === 'dark' ? Sun : Moon,
        run: toggle,
      },
      { id: 'language', label: lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية', hint: t('Action'), icon: Languages, run: toggleLang },
      { id: 'logout', label: t('Sign out'), hint: t('Action'), icon: LogOut, run: logout },
    ]
  }, [can, navigate, theme, toggle, logout, t, lang, toggleLang])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands
      .map((c) => ({ c, i: c.label.toLowerCase().indexOf(q) }))
      .filter(({ c, i }) => i >= 0 || c.label.toLowerCase().split(' ').some((w) => w.startsWith(q)))
      .sort((a, b) => (a.i < 0 ? 99 : a.i) - (b.i < 0 ? 99 : b.i))
      .map(({ c }) => c)
  }, [commands, query])

  useEffect(() => {
    if (open) {
      returnFocus.current = document.activeElement
      setQuery('')
      setActive(0)
    } else {
      returnFocus.current?.focus?.()
    }
  }, [open])

  useEffect(() => setActive(0), [query])

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const run = (command) => {
    onClose()
    command?.run()
  }

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(a + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(results[active])
    } else if (e.key === 'Escape') {
      onClose()
    } else if (e.key === 'Tab') {
      e.preventDefault() // keep focus inside the dialog
    }
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-start justify-center px-4 pt-[12vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
        >
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('Command palette')}
            className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_40px_120px_-30px_rgba(0,0,0,0.6)]"
            initial={{ opacity: 0, scale: 0.94, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onKeyDown={onKeyDown}
          >
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Search className="size-[18px] text-muted" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('Search pages and actions…')}
                className="h-14 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-muted"
                aria-controls="palette-list"
                aria-activedescendant={results[active] ? `cmd-${results[active].id}` : undefined}
              />
              <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold text-muted">Esc</kbd>
            </div>
            <ul id="palette-list" ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
              {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">{t('No matches for “{q}”', { q: query })}</li>}
              {results.map((c, i) => {
                const Icon = c.icon
                const isActive = i === active
                return (
                  <motion.li
                    key={c.id}
                    id={`cmd-${c.id}`}
                    data-index={i}
                    role="option"
                    aria-selected={isActive}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(i, 10) * 0.018 }}
                    onMouseMove={() => setActive(i)}
                    onClick={() => run(c)}
                    className={cn(
                      'relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm',
                      isActive ? 'text-fg' : 'text-muted',
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="palette-active"
                        className="absolute inset-0 rounded-xl bg-surface-2 ring-1 ring-line"
                        transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                      />
                    )}
                    <span
                      className={cn(
                        'relative grid size-8 place-items-center rounded-lg border border-line bg-surface',
                        isActive && 'border-volt/50 text-volt-strong dark:text-volt',
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="relative flex-1 font-medium">{c.label}</span>
                    <span className="relative text-xs text-muted">{c.hint}</span>
                    {isActive && <CornerDownLeft className="rtl:-scale-x-100 relative size-3.5 text-muted" />}
                  </motion.li>
                )
              })}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
