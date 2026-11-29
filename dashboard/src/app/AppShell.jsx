import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronsLeft, LogOut, Menu, Moon, Search, Sun, X, Zap } from 'lucide-react'
import { navigation, findNavItem } from './navigation'
import { useAuth } from '../providers/AuthProvider'
import { useTheme } from '../providers/ThemeProvider'
import { Logo, LogoMark } from '../components/Logo'
import { Odometer } from '../components/Odometer'
import { LoadWave } from '../components/LoadWave'
import { CommandPalette } from '../components/CommandPalette'
import { NotificationBell } from '../components/NotificationBell'
import { useActiveSessions } from '../lib/queries'
import { cn } from '../lib/cn'
import { initials, titleCase } from '../lib/format'
import { useI18n, useT } from '../i18n'

const ease = [0.22, 1, 0.36, 1]
const formatKw = (v) => `${Math.round(v)}`

export default function AppShell() {
  const { pathname } = useLocation()
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('ecar-sidebar') === 'collapsed'
    } catch {
      return false
    }
  })
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const menuButtonRef = useRef(null)

  useEffect(() => setMobileOpen(false), [pathname])

  // Ctrl/⌘ + K opens the command palette from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const toggleCollapsed = () =>
    setCollapsed((c) => {
      try {
        localStorage.setItem('ecar-sidebar', c ? 'expanded' : 'collapsed')
      } catch {
        /* ignore */
      }
      return !c
    })

  const closeDrawer = useCallback(() => {
    setMobileOpen(false)
    menuButtonRef.current?.focus()
  }, [])

  return (
    <div className="min-h-dvh bg-bg">
      {/* Desktop sidebar */}
      <motion.aside
        className="fixed inset-y-0 start-0 z-30 hidden border-e border-line bg-surface/85 backdrop-blur-xl lg:block print:!hidden"
        animate={{ width: collapsed ? 80 : 268 }}
        transition={{ duration: 0.4, ease }}
      >
        <Sidebar collapsed={collapsed} onToggle={toggleCollapsed} />
      </motion.aside>

      <MobileDrawer open={mobileOpen} onClose={closeDrawer} />

      <div
        inert={mobileOpen}
        className="relative flex min-h-dvh flex-col transition-[padding] duration-[400ms] ease-[cubic-bezier(0.22,1,0.36,1)] lg:ps-[var(--sidebar)] print:!ps-0"
        style={{ '--sidebar': collapsed ? '80px' : '268px' }}
      >
        <div className="aurora fixed! lg:start-[var(--sidebar)]!" aria-hidden />
        <RouteProgress pathname={pathname} />
        <Topbar menuButtonRef={menuButtonRef} onMenu={() => setMobileOpen(true)} onSearch={() => setPaletteOpen(true)} />
        <main className="relative flex-1 px-4 pt-5 pb-14 sm:px-6 lg:px-8">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 0.5, ease }}
            className="mx-auto max-w-[1440px]"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  )
}

/* ---------------------------------------------------------------- route progress */

/** A beam that runs across the top edge whenever the page changes. */
function RouteProgress({ pathname }) {
  return (
    <AnimatePresence>
      <motion.div
        key={pathname}
        className="pointer-events-none fixed top-0 end-0 start-0 z-50 h-[2px] origin-left rtl:origin-right bg-gradient-to-r rtl:bg-gradient-to-l from-surge via-volt to-volt lg:start-[var(--sidebar)]"
        initial={{ scaleX: 0, opacity: 1 }}
        animate={{ scaleX: 1, opacity: [1, 1, 0] }}
        transition={{ duration: 0.7, ease, opacity: { times: [0, 0.7, 1], duration: 0.9 } }}
        aria-hidden
      />
    </AnimatePresence>
  )
}

/* ---------------------------------------------------------------- sidebar */

function Sidebar({ collapsed, onToggle, layoutGroup = 'desktop' }) {
  const { can } = useAuth()
  const t = useT()
  let order = 0

  return (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-[72px] shrink-0 items-center border-b border-line', collapsed ? 'justify-center' : 'px-5')}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={collapsed ? 'mark' : 'logo'}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2 }}
          >
            {collapsed ? <LogoMark /> : <Logo />}
          </motion.div>
        </AnimatePresence>
      </div>

      <nav aria-label={t('Main')} className="scroll-fade flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {navigation.map((section, si) => {
          const items = section.items.filter((item) => can(item.permission))
          if (!items.length) return null
          return (
            <div key={si}>
              {section.title && !collapsed && (
                <div className="mb-1.5 px-3 text-[10.5px] font-bold tracking-[0.16em] text-muted uppercase">{t(section.title)}</div>
              )}
              {section.title && collapsed && <div className="mx-auto mb-2 h-px w-6 bg-line" />}
              <ul className="space-y-0.5">
                {items.map((item) => (
                  <motion.li
                    key={item.to}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 + order++ * 0.03, duration: 0.4, ease }}
                  >
                    <NavItem item={item} collapsed={collapsed} layoutGroup={layoutGroup} />
                  </motion.li>
                ))}
              </ul>
            </div>
          )
        })}
      </nav>

      <LivePower collapsed={collapsed} />

      {onToggle && (
        <div className="border-t border-line p-3">
          <button
            onClick={onToggle}
            className={cn(
              'flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-fg',
              collapsed && 'justify-center px-0',
            )}
            aria-label={collapsed ? t('Expand sidebar') : t('Collapse sidebar')}
            aria-expanded={!collapsed}
          >
            <motion.span animate={{ rotate: collapsed ? 180 : 0 }} transition={{ duration: 0.4, ease }}>
              <ChevronsLeft className="size-[18px] rtl:-scale-x-100" />
            </motion.span>
            {!collapsed && t('Collapse')}
          </button>
        </div>
      )}
    </div>
  )
}

function NavItem({ item, collapsed, layoutGroup }) {
  const Icon = item.icon
  const t = useT()
  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={collapsed ? t(item.label) : undefined}
      aria-label={collapsed ? t(item.label) : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors',
          collapsed && 'justify-center px-0',
          isActive ? 'text-fg' : 'text-muted hover:bg-surface-2/70 hover:text-fg',
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId={`nav-active-${layoutGroup}`}
              className="absolute inset-0 rounded-xl bg-surface-2 ring-1 ring-line"
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            >
              <span className="absolute inset-y-2 start-0 w-[3px] rounded-full bg-volt shadow-[0_0_12px_var(--volt)]" />
            </motion.span>
          )}
          <Icon
            className={cn(
              'relative size-[18px] shrink-0 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6',
              isActive && 'text-volt-strong dark:text-volt',
            )}
          />
          {!collapsed && <span className="relative truncate">{t(item.label)}</span>}
        </>
      )}
    </NavLink>
  )
}

/** Live network power (sum of kW of active sessions) with a small oscilloscope. */
function LivePower({ collapsed }) {
  const { can } = useAuth()
  const t = useT()
  const { totalKw, count } = useActiveSessions()
  if (!can('sessions.view')) return null
  const level = Math.min(1, totalKw / 300)

  if (collapsed) {
    return (
      <div className="flex justify-center pb-3" title={t('{kw} kW · {count} charging', { kw: Math.round(totalKw), count })}>
        <span className="relative grid size-10 place-items-center rounded-xl border border-line bg-surface-2">
          {count > 0 && <span className="absolute inset-0 animate-ping rounded-xl border border-volt/40" />}
          <Zap className={cn('size-4', count > 0 ? 'text-volt-strong dark:text-volt' : 'text-muted')} />
        </span>
      </div>
    )
  }

  // hidden on short screens so the menu above gets the room
  return (
    <div className="mx-3 mb-3 hidden overflow-hidden rounded-2xl border border-line bg-surface-2/70 [@media(min-height:980px)]:block">
      <div className="flex items-end justify-between px-3.5 pt-3">
        <div>
          <div className="text-[10px] font-bold tracking-[0.14em] text-muted uppercase">{t('Network load')}</div>
          <div className="mt-1 font-display text-xl leading-none font-semibold text-fg">
            <Odometer value={totalKw} format={formatKw} /> <span className="text-xs font-semibold text-muted">kW</span>
          </div>
        </div>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold',
            count > 0 ? 'bg-volt-soft text-volt-strong dark:text-volt' : 'bg-surface-3 text-muted',
          )}
        >
          {count > 0 && <span className="size-1.5 animate-pulse rounded-full bg-current" />}
          {t('{count} live', { count })}
        </span>
      </div>
      <div className="h-10">
        <LoadWave level={level} lines={2} />
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- mobile drawer */

function MobileDrawer({ open, onClose }) {
  const panelRef = useRef(null)
  const { rtl } = useI18n()
  const t = useT()

  useEffect(() => {
    if (!open) return
    const panel = panelRef.current
    panel?.querySelector('a, button')?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && panel) {
        // keep keyboard focus inside the drawer
        const focusable = [...panel.querySelectorAll('a, button')]
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('Navigation')}
            className="fixed inset-y-0 start-0 z-50 w-[284px] border-e border-line bg-surface lg:hidden"
            initial={{ x: rtl ? 300 : -300 }}
            animate={{ x: 0 }}
            exit={{ x: rtl ? 300 : -300 }}
            transition={{ duration: 0.38, ease }}
          >
            <button
              onClick={onClose}
              className="absolute top-5 end-4 z-10 rounded-lg p-1.5 text-muted hover:bg-surface-2"
              aria-label={t('Close menu')}
            >
              <X className="size-5" />
            </button>
            <Sidebar collapsed={false} layoutGroup="mobile" />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

/* ---------------------------------------------------------------- top bar */

function Topbar({ onMenu, onSearch, menuButtonRef }) {
  const { pathname } = useLocation()
  const current = findNavItem(pathname)
  const { theme, toggle } = useTheme()
  const { lang, toggle: toggleLang } = useI18n()
  const t = useT()
  const title = t(current?.label ?? 'Not found')

  useEffect(() => {
    document.title = `${title} · ECar Stations`
  }, [title])

  return (
    <header className="sticky top-0 z-20 flex h-[72px] print:hidden items-center gap-3 border-b border-line bg-bg/70 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <button
        ref={menuButtonRef}
        onClick={onMenu}
        className="rounded-xl p-2 text-muted hover:bg-surface-2 lg:hidden"
        aria-label={t('Open menu')}
      >
        <Menu className="size-5" />
      </button>

      <div className="min-w-0 flex-1">
        <AnimatePresence mode="wait">
          <motion.p
            key={title}
            initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
            transition={{ duration: 0.25 }}
            className="truncate font-display text-lg font-semibold tracking-tight text-fg"
          >
            {title}
          </motion.p>
        </AnimatePresence>
      </div>

      <button
        onClick={onSearch}
        className="group hidden h-10 w-64 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-sm text-muted transition-colors hover:border-line-strong hover:text-fg md:flex"
      >
        <Search className="size-4" />
        <span className="flex-1 text-start">{t('Search or jump to…')}</span>
        <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold">Ctrl K</kbd>
      </button>
      <button
        onClick={onSearch}
        className="grid size-10 place-items-center rounded-xl border border-line bg-surface text-muted md:hidden"
        aria-label={t('Search')}
      >
        <Search className="size-[18px]" />
      </button>

      <NotificationBell />

      <button
        onClick={toggleLang}
        className="relative grid h-10 min-w-10 place-items-center overflow-hidden rounded-xl border border-line bg-surface px-2 font-display text-sm font-bold text-muted transition-colors hover:text-fg"
        aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
        title={lang === 'ar' ? 'English' : 'العربية'}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={lang}
            initial={{ y: 18, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -18, opacity: 0 }}
            transition={{ duration: 0.25, ease }}
          >
            {lang === 'ar' ? 'EN' : 'ع'}
          </motion.span>
        </AnimatePresence>
      </button>

      <button
        onClick={toggle}
        className="relative grid size-10 place-items-center overflow-hidden rounded-xl border border-line bg-surface text-muted transition-colors hover:text-fg"
        aria-label={theme === 'dark' ? t('Switch to light theme') : t('Switch to dark theme')}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={theme}
            initial={{ y: 22, opacity: 0, rotate: -90 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            exit={{ y: -22, opacity: 0, rotate: 90 }}
            transition={{ duration: 0.3, ease }}
          >
            {theme === 'dark' ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
          </motion.span>
        </AnimatePresence>
      </button>

      <UserMenu />
    </header>
  )
}

function UserMenu() {
  const { user, role, logout } = useAuth()
  const t = useT()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const buttonRef = useRef(null)

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        buttonRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        ref={buttonRef}
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-3 rounded-xl border border-line bg-surface py-1.5 pe-1.5 ps-1.5 transition-colors hover:bg-surface-2 sm:pe-3"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t('Account menu for {name}', { name: user?.full_name ?? '' })}
      >
        <span className="grid size-7 place-items-center rounded-lg bg-primary font-display text-xs font-bold text-primary-fg">
          {initials(user?.full_name)}
        </span>
        <span className="hidden text-start leading-tight sm:block">
          <span className="block max-w-[140px] truncate text-[13px] font-semibold text-fg">{user?.full_name}</span>
          <span className="block text-[11px] text-muted">{t(titleCase(role ?? ''))}</span>
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
            className="absolute end-0 mt-2 w-64 ltr:origin-top-right rtl:origin-top-left rounded-2xl border border-line bg-surface p-2 shadow-card"
          >
            <div className="px-3 py-2.5">
              <div className="truncate text-sm font-semibold text-fg">{user?.full_name}</div>
              <div className="truncate text-xs text-muted">{user?.email}</div>
              {user?.station && (
                <div className="mt-2 inline-flex rounded-md bg-volt-soft px-2 py-0.5 text-[11px] font-semibold text-volt-strong dark:text-volt">
                  {user.station.name}
                </div>
              )}
            </div>
            <div className="my-1 h-px bg-line" />
            <button
              role="menuitem"
              onClick={logout}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-bad transition-colors hover:bg-bad-soft"
            >
              <LogOut className="size-4 rtl:-scale-x-100" /> {t('Sign out')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
