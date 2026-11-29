import {
  BatteryCharging,
  CalendarClock,
  ChartColumnBig,
  CreditCard,
  Gauge,
  LifeBuoy,
  MapPinned,
  Megaphone,
  Plug,
  PlugZap,
  ShieldCheck,
  Star,
  Tags,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react'

/**
 * Sidebar sections. `permission` is the Spatie permission the API requires
 * for that page — items the signed-in admin can't use are hidden.
 */
export const navigation = [
  {
    title: null,
    items: [{ to: '/', label: 'Overview', icon: Gauge, end: true }],
  },
  {
    title: 'Operations',
    items: [
      { to: '/sessions', label: 'Charging sessions', icon: BatteryCharging, permission: 'sessions.view' },
      { to: '/stations', label: 'Stations', icon: MapPinned, permission: 'stations.view' },
      { to: '/chargers', label: 'Chargers', icon: PlugZap, permission: 'chargers.view' },
      { to: '/reservations', label: 'Reservations', icon: CalendarClock, permission: 'reservations.view' },
    ],
  },
  {
    title: 'Finance',
    items: [
      { to: '/payments', label: 'Payments', icon: CreditCard, permission: 'payments.view' },
      { to: '/wallets', label: 'Wallet activity', icon: Wallet, permission: 'payments.view' },
      { to: '/pricing', label: 'Pricing', icon: Tags, permission: 'pricing.view' },
    ],
  },
  {
    title: 'People',
    items: [
      { to: '/users', label: 'EV drivers', icon: Users, permission: 'users.view' },
      { to: '/staff', label: 'Staff', icon: UserCog, permission: 'users.view' },
      { to: '/roles', label: 'Roles & access', icon: ShieldCheck, permission: 'roles.view' },
    ],
  },
  {
    title: 'Support',
    items: [
      { to: '/tickets', label: 'Tickets', icon: LifeBuoy, permission: 'tickets.view' },
      { to: '/reviews', label: 'Reviews', icon: Star, permission: 'stations.view' },
      { to: '/broadcast', label: 'Send notification', icon: Megaphone, permission: 'users.update' },
    ],
  },
  {
    title: 'Insights',
    items: [
      { to: '/reports', label: 'Reports', icon: ChartColumnBig, permission: 'reports.view' },
      { to: '/connectors', label: 'Connector types', icon: Plug, permission: 'chargers.view' },
    ],
  },
]

export const allNavItems = navigation.flatMap((section) => section.items)

/** The nav item that owns a path (e.g. /sessions/12 → Charging sessions), or null for unknown paths. */
export function findNavItem(pathname) {
  return (
    allNavItems.find((item) =>
      item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`),
    ) ?? null
  )
}
