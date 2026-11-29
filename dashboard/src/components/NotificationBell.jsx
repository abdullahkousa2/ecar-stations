import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import { Bell, BellRing, CarFront, CheckCheck, Loader2, LifeBuoy, Megaphone, MessageSquare } from 'lucide-react'
import { api, unwrap } from '../lib/api'
import { disablePush, enablePush, notificationRoute, onForegroundMessage, pushStatus } from '../lib/push'
import { relative } from '../lib/format'
import { cn } from '../lib/cn'
import { tNow, useI18n, useT } from '../i18n'

const ICON = { ticket_created: LifeBuoy, ticket_reply: MessageSquare, vehicle_overstay: CarFront, system_announcement: Megaphone }

/** The signed-in admin's own inbox + browser push switch. */
export function NotificationBell() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [pushOn, setPushOn] = useState(() => pushStatus() === 'enabled')
  const t = useT()
  const ref = useRef(null)

  const inbox = useQuery({
    queryKey: ['notifications'],
    queryFn: () => unwrap(api.get('/notifications')),
    refetchInterval: 30_000,
  })
  const unread = inbox.data?.unread_count ?? 0
  const items = inbox.data?.notifications?.data ?? []

  // Foreground pushes: toast them and refresh anything they're about.
  useEffect(() => {
    let unsubscribe = () => {}
    onForegroundMessage((payload) => {
      const title = payload.notification?.title ?? tNow('New notification')
      const route = notificationRoute({ data: payload.data, type: payload.data?.type })
      toast(title, {
        description: payload.notification?.body,
        icon: <BellRing className="size-4" />,
        action: route ? { label: tNow('Open'), onClick: () => navigate(route) } : undefined,
      })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      if (payload.data?.ticket_id) queryClient.invalidateQueries({ queryKey: ['tickets'] })
      if (payload.data?.type === 'vehicle_overstay') queryClient.invalidateQueries({ queryKey: ['chargers'] })
    }).then((fn) => (unsubscribe = fn))
    return () => unsubscribe()
  }, [navigate, queryClient, pushOn])

  useEffect(() => {
    if (!open) return
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const markRead = useMutation({
    mutationFn: (id) => api.put(`/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })
  const markAll = useMutation({
    mutationFn: () => api.put('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  })

  const openItem = (n) => {
    if (!n.read_at) markRead.mutate(n.id)
    const route = notificationRoute(n)
    if (route) {
      setOpen(false)
      navigate(route)
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative grid size-10 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:text-fg"
        aria-label={unread ? t('Notifications, {count} unread', { count: unread }) : t('Notifications')}
        aria-expanded={open}
      >
        <motion.span key={unread} animate={unread ? { rotate: [0, -18, 14, -8, 0] } : {}} transition={{ duration: 0.6 }}>
          <Bell className="size-[18px]" />
        </motion.span>
        <AnimatePresence>
          {unread > 0 && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 20 }}
              className="absolute -top-1.5 -end-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-bad px-1 text-[10px] font-bold text-primary-fg ring-2 ring-bg"
            >
              {unread > 99 ? '99+' : unread}
            </motion.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 480, damping: 34 }}
            className="absolute end-0 z-40 mt-2 w-[min(92vw,380px)] ltr:origin-top-right rtl:origin-top-left overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)]"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <div>
                <div className="font-display text-[15px] font-semibold text-fg">{t('Notifications')}</div>
                <div className="text-xs text-muted">{unread ? t('{count} unread', { count: unread }) : t('All caught up')}</div>
              </div>
              {unread > 0 && (
                <button
                  onClick={() => markAll.mutate()}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted hover:bg-surface-2 hover:text-fg"
                >
                  <CheckCheck className="size-3.5" /> {t('Mark all read')}
                </button>
              )}
            </div>
            <ul className="max-h-[380px] overflow-y-auto p-1.5">
              {inbox.isLoading ? (
                <li className="grid place-items-center py-10 text-muted">
                  <Loader2 className="size-5 animate-spin" />
                </li>
              ) : items.length === 0 ? (
                <li className="px-4 py-10 text-center text-sm text-muted">
                  {t('Nothing yet. New tickets, driver replies and overstaying vehicles show up here.')}
                </li>
              ) : (
                items.map((n, i) => {
                  const Icon = ICON[n.type] ?? Bell
                  return (
                    <motion.li
                      key={n.id}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: Math.min(i, 8) * 0.03 }}
                    >
                      <button
                        onClick={() => openItem(n)}
                        className={cn('flex w-full gap-3 rounded-xl px-3 py-2.5 text-start transition-colors hover:bg-surface-2', !n.read_at && 'bg-volt-soft/40')}
                      >
                        <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', n.read_at ? 'bg-surface-2 text-muted' : 'bg-volt-soft text-volt-strong dark:text-volt')}>
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-fg">{n.title}</span>
                            <span className="shrink-0 text-[11px] text-muted">{relative(n.created_at)}</span>
                          </span>
                          <span className="line-clamp-2 text-xs text-muted">{n.body}</span>
                        </span>
                        {!n.read_at && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-volt" aria-label={t('Unread')} />}
                      </button>
                    </motion.li>
                  )
                })
              )}
            </ul>
            <PushSwitch onChange={(s) => setPushOn(s === 'enabled')} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function PushSwitch({ onChange }) {
  const { rtl, t } = useI18n()
  const [status, setStatus] = useState(pushStatus)
  const [busy, setBusy] = useState(false)
  const on = status === 'enabled'

  const toggle = async () => {
    setBusy(true)
    try {
      if (on) {
        await disablePush()
        toast(t('Desktop alerts turned off for this browser'))
      } else {
        await enablePush()
        toast.success(t('Desktop alerts are on'), { description: t('You’ll get a system notification even when this tab is in the background.') })
      }
    } catch (e) {
      toast.error(t(e?.message ?? 'Couldn’t change desktop alerts'))
    } finally {
      const next = pushStatus()
      setStatus(next)
      onChange?.(next)
      setBusy(false)
    }
  }

  const hint = {
    unsupported: t('This browser can’t receive push notifications.'),
    unconfigured: t('Firebase isn’t configured in the dashboard .env file.'),
    denied: t('Blocked in the browser — allow notifications for this site first.'),
  }[status]

  return (
    <div className="flex items-center gap-3 border-t border-line bg-surface-2/60 px-4 py-3">
      <BellRing className={cn('size-4 shrink-0', on ? 'text-volt-strong dark:text-volt' : 'text-muted')} />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-fg">{t('Desktop alerts')}</div>
        <div className="text-xs text-muted">{hint ?? (on ? t('On for this browser (Chrome / Firefox)') : t('Get pushes even when the tab is closed'))}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={t('Desktop alerts')}
        disabled={busy || !!hint}
        onClick={toggle}
        className={cn('relative h-6 w-11 shrink-0 rounded-full border transition-colors disabled:opacity-50', on ? 'border-transparent bg-volt' : 'border-line-strong bg-surface-3')}
      >
        <motion.span
          className={cn('absolute top-0.5 start-0.5 grid size-[18px] place-items-center rounded-full shadow', on ? 'bg-primary-fg' : 'bg-surface')}
          animate={{ x: on ? (rtl ? -20 : 20) : 0 }}
          transition={{ type: 'spring', stiffness: 600, damping: 32 }}
        >
          {busy && <Loader2 className="size-3 animate-spin text-muted" />}
        </motion.span>
      </button>
    </div>
  )
}
