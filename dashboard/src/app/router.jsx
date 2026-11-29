import { lazy, Suspense } from 'react'
import { createBrowserRouter, Link } from 'react-router'
import { Compass } from 'lucide-react'
import AppShell from './AppShell'
import { GuestOnly, RequireAuth, RequirePermission } from './guards'
import { allNavItems } from './navigation'
import Login from '../pages/Login'
import Overview from '../pages/Overview'
import Placeholder from '../pages/Placeholder'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/EmptyState'
import { buttonClass } from '../components/ui/Button'
import { Skeleton } from '../components/ui/Skeleton'
import { useT } from '../i18n'
import { driverRoutes } from '../driver/routes'

// Section pages load on first visit (keeps the first paint small); Login and Overview load eagerly.
const StationsPage = lazy(() => import('../pages/stations'))
const ChargersPage = lazy(() => import('../pages/chargers/ChargersPage'))
const ConnectorsPage = lazy(() => import('../pages/connectors/ConnectorsPage'))
const PricingPage = lazy(() => import('../pages/pricing/PricingPage'))
const SessionsPage = lazy(() => import('../pages/sessions'))
const ReservationsPage = lazy(() => import('../pages/reservations/ReservationsPage'))
const PaymentsPage = lazy(() => import('../pages/payments/PaymentsPage'))
const WalletsPage = lazy(() => import('../pages/wallets/WalletsPage'))
const UsersPage = lazy(() => import('../pages/users'))
const StaffPage = lazy(() => import('../pages/staff/StaffPage'))
const RolesPage = lazy(() => import('../pages/roles/RolesPage'))
const TicketsPage = lazy(() => import('../pages/tickets/TicketsPage'))
const ReviewsPage = lazy(() => import('../pages/reviews/ReviewsPage'))
const BroadcastPage = lazy(() => import('../pages/broadcast/BroadcastPage'))
const ReportsPage = lazy(() => import('../pages/reports/ReportsPage'))

// Pages are registered here as they are built; the rest show a placeholder.
const pages = {
  '/stations': StationsPage,
  '/chargers': ChargersPage,
  '/connectors': ConnectorsPage,
  '/pricing': PricingPage,
  '/sessions': SessionsPage,
  '/reservations': ReservationsPage,
  '/payments': PaymentsPage,
  '/wallets': WalletsPage,
  '/users': UsersPage,
  '/staff': StaffPage,
  '/roles': RolesPage,
  '/tickets': TicketsPage,
  '/reviews': ReviewsPage,
  '/broadcast': BroadcastPage,
  '/reports': ReportsPage,
}

const sectionRoutes = allNavItems
  .filter((item) => item.to !== '/')
  .map((item) => {
    const Page = pages[item.to] ?? Placeholder
    return {
      path: `${item.to.slice(1)}/*`,
      element: (
        <RequirePermission permission={item.permission}>
          <Suspense fallback={<PageSkeleton />}>
            <Page />
          </Suspense>
        </RequirePermission>
      ),
    }
  })

function PageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-[220px] rounded-3xl" />
      <Skeleton className="h-[420px] rounded-2xl" />
    </div>
  )
}

function NotFound() {
  const t = useT()
  return (
    <Card>
      <EmptyState
        icon={Compass}
        title={t('Page not found')}
        description={t('The address doesn’t match any dashboard page.')}
        action={
          <Link to="/" className={buttonClass({ variant: 'secondary' })}>
            {t('Back to overview')}
          </Link>
        }
      />
    </Card>
  )
}

export const router = createBrowserRouter([
  driverRoutes,
  {
    element: <GuestOnly />,
    children: [{ path: '/login', element: <Login /> }],
  },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppShell />,
        children: [{ index: true, element: <Overview /> }, ...sectionRoutes, { path: '*', element: <NotFound /> }],
      },
    ],
  },
])
