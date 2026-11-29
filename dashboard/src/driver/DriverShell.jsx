import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router'
import { motion } from 'motion/react'
import { BatteryCharging, CalendarClock, Car, History, LifeBuoy, LogOut, MapPinned, Moon, Sun, Wallet } from 'lucide-react'
import { LogoMark } from '../components/Logo'
import { SplashScreen } from '../app/guards'
import { useTheme } from '../providers/ThemeProvider'
import { initials } from '../lib/format'
import { cn } from '../lib/cn'
import { useDriverAuth } from './DriverAuth'
import { useActiveSession } from './queries'

const nav = [
  { to: '/driver', label: 'Stations', icon: MapPinned, end: true },
  { to: '/driver/charging', label: 'Charging', icon: BatteryCharging, live: true },
  { to: '/driver/history', label: 'History', icon: History },
  { to: '/driver/reservations', label: 'Reservations', icon: CalendarClock },
  { to: '/driver/wallet', label: 'Wallet', icon: Wallet },
  { to: '/driver/vehicles', label: 'My cars', icon: Car },
  { to: '/driver/support', label: 'Support', icon: LifeBuoy },
]

/** Signed-in drivers only. */
export function RequireDriver() {
  const { status } = useDriverAuth()
  const location = useLocation()
  if (status === 'loading') return <SplashScreen />
  if (status !== 'authenticated') return <Navigate to="/driver/login" replace state={{ from: location.pathname }} />
  return <DriverShell />
}

/** The sign-in page is for guests only. */
export function DriverGuestOnly({ children }) {
  const { status } = useDriverAuth()
  if (status === 'loading') return <SplashScreen />
  if (status === 'authenticated') return <Navigate to="/driver" replace />
  return children
}

function DriverShell() {
  const { user, logout } = useDriverAuth()
  const { theme, toggle } = useTheme()
  const { data: active } = useActiveSession(8000)

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link to="/driver" className="flex items-center gap-2.5">
            <LogoMark />
            <div className="leading-none">
              <div className="font-display text-[15px] font-bold tracking-tight text-fg">ECar Stations</div>
              <div className="mt-1 text-[10px] font-bold tracking-[0.18em] text-muted uppercase">Driver</div>
            </div>
          </Link>

          <div className="ms-auto flex items-center gap-2">
            <button
              onClick={toggle}
              className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:text-fg"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface py-1 ps-1 pe-3">
              <span className="grid size-7 place-items-center rounded-lg bg-primary text-xs font-bold text-primary-fg">{initials(user?.full_name)}</span>
              <div className="hidden leading-tight sm:block">
                <div className="text-[13px] font-semibold text-fg">{user?.full_name}</div>
                <div dir="ltr" className="text-[11px] text-muted">{user?.phone}</div>
              </div>
            </div>
            <button
              onClick={logout}
              className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:text-bad"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="size-4" />
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6" aria-label="Driver sections">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors',
                  isActive ? 'text-fg' : 'text-muted hover:text-fg',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span layoutId="driver-nav-pill" className="absolute inset-0 rounded-xl bg-surface-2" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
                  )}
                  <item.icon className="relative size-4" />
                  <span className="relative">{item.label}</span>
                  {item.live && active && (
                    <span className="relative flex size-2">
                      <span className="absolute inset-0 animate-ping rounded-full bg-volt opacity-70" />
                      <span className="relative size-2 rounded-full bg-volt" />
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        <Outlet />
      </main>
    </div>
  )
}
