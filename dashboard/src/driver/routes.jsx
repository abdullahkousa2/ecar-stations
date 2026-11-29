import { lazy, Suspense } from 'react'
import { Outlet } from 'react-router'
import { Skeleton } from '../components/ui/Skeleton'
import { DriverAuthProvider } from './DriverAuth'
import { DriverGuestOnly, RequireDriver } from './DriverShell'
import DriverLogin from './DriverLogin'

const Stations = lazy(() => import('./pages/Stations'))
const Charging = lazy(() => import('./pages/Charging'))
const History = lazy(() => import('./pages/History'))
const Reservations = lazy(() => import('./pages/Reservations'))
const Wallet = lazy(() => import('./pages/Wallet'))
const Vehicles = lazy(() => import('./pages/Vehicles'))
const Support = lazy(() => import('./pages/Support'))

/** Gives every /driver page the driver session (separate from the staff session). */
function DriverRoot() {
  return (
    <DriverAuthProvider>
      <Outlet />
    </DriverAuthProvider>
  )
}

const page = (Page) => (
  <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
    <Page />
  </Suspense>
)

/** Mounted in app/router.jsx as one top-level route; nothing here touches the staff routes. */
export const driverRoutes = {
  path: '/driver',
  element: <DriverRoot />,
  children: [
    {
      path: 'login',
      element: (
        <DriverGuestOnly>
          <DriverLogin />
        </DriverGuestOnly>
      ),
    },
    {
      element: <RequireDriver />,
      children: [
        { index: true, element: page(Stations) },
        { path: 'charging', element: page(Charging) },
        { path: 'history', element: page(History) },
        { path: 'reservations', element: page(Reservations) },
        { path: 'wallet', element: page(Wallet) },
        { path: 'vehicles', element: page(Vehicles) },
        { path: 'support', element: page(Support) },
      ],
    },
  ],
}
