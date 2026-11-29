import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { motion } from 'motion/react'
import { RefreshCw, ShieldOff, WifiOff } from 'lucide-react'
import { useAuth } from '../providers/AuthProvider'
import { LogoMark } from '../components/Logo'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/EmptyState'
import { EnergyField } from '../components/EnergyField'
import { useT } from '../i18n'

export function SplashScreen() {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-bg">
      <EnergyField interactive={false} density={0.4} className="opacity-60" />
      <div className="relative grid place-items-center">
        <motion.span
          className="absolute size-24 rounded-full border border-volt/40"
          animate={{ scale: [0.6, 1.4], opacity: [0.8, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeOut' }}
        />
        <motion.div animate={{ scale: [1, 1.06, 1] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}>
          <LogoMark className="size-12" />
        </motion.div>
      </div>
    </div>
  )
}

function OfflineScreen() {
  const { retry, signOutLocally } = useAuth()
  const t = useT()
  const [busy, setBusy] = useState(false)
  const onRetry = async () => {
    setBusy(true)
    await retry()
    setBusy(false)
  }
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-bg px-4">
      <EnergyField interactive={false} density={0.25} className="opacity-50" />
      <Card spotlight={false} className="relative w-full max-w-md p-2">
        <EmptyState
          icon={WifiOff}
          title={t('Can’t reach the server')}
          description={t('Your session is still saved. Check that Laravel is running (php artisan serve), then try again.')}
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button onClick={onRetry} loading={busy}>
                {!busy && <RefreshCw className="size-4" />} {t('Try again')}
              </Button>
              <Button variant="ghost" onClick={signOutLocally}>
                {t('Sign out')}
              </Button>
            </div>
          }
        />
      </Card>
    </div>
  )
}

/** Signed-in staff only; remembers where they were heading. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <SplashScreen />
  if (status === 'offline') return <OfflineScreen />
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

/** The login page is for guests only. */
export function GuestOnly() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <SplashScreen />
  if (status === 'offline') return <OfflineScreen />
  if (status === 'authenticated') return <Navigate to={location.state?.from ?? '/'} replace />
  return <Outlet />
}

/** Wraps a page that needs a Spatie permission (the API enforces it too). */
export function RequirePermission({ permission, children }) {
  const { can } = useAuth()
  const t = useT()
  if (can(permission)) return children
  return (
    <Card>
      <EmptyState
        icon={ShieldOff}
        title={t('You don’t have access to this page')}
        description={t('Your role doesn’t include this area. Ask a super admin if you need it.')}
      />
    </Card>
  )
}
