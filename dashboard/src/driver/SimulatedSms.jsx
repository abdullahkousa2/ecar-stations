import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { BellRing, Mail, MessageSquareText, X } from 'lucide-react'
import { toast } from 'sonner'

/**
 * Local mode only. There is no SMS or email gateway, so this plays the part of the message a user
 * would receive. It shows only when the API returned `dev_sms` / `dev_email` (APP_ENV=local).
 *
 * The message is delivered as a real operating-system notification (Windows notification centre in
 * Chrome) through the browser Notification API. If notifications are not allowed, a clearly
 * labelled pop-up inside the page is the fallback.
 */
const supported = () => typeof window !== 'undefined' && 'Notification' in window

function showSystemNotification(sms, email) {
  const n = new Notification(email ? 'ECar Stations: your login code' : 'ECar Stations: verification code', {
    body: sms.message,
    tag: 'ecar-login-code', // a newer code replaces the previous one
    renotify: true,
    icon: '/favicon.ico',
  })
  n.onclick = () => {
    window.focus()
    n.close()
  }
}

export function SimulatedSms({ sms, onUse, onClose }) {
  const [system, setSystem] = useState(false) // true once delivered as a Windows notification
  const [permission, setPermission] = useState(supported() ? Notification.permission : 'denied')
  const lastShown = useRef(null)
  const email = sms?.channel === 'email'

  // New message: send it to the operating system when we are allowed to.
  useEffect(() => {
    if (!sms || lastShown.current === sms.message) return
    lastShown.current = sms.message
    setSystem(false)
    if (!supported()) return

    let cancelled = false
    ;(async () => {
      let current = Notification.permission
      if (current === 'default') current = await Notification.requestPermission().catch(() => 'default')
      if (cancelled) return
      setPermission(current)
      if (current === 'granted') {
        showSystemNotification(sms, email)
        setSystem(true)
        toast.success('Code sent to your notifications', { description: 'Open the Windows notification centre to read it.' })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [sms, email])

  // The in-page fallback stays for a minute, like a message sitting on the lock screen.
  useEffect(() => {
    if (!sms || system) return
    const id = setTimeout(onClose, 60_000)
    return () => clearTimeout(id)
  }, [sms, system, onClose])

  const allowNotifications = async () => {
    const result = await Notification.requestPermission().catch(() => 'denied')
    setPermission(result)
    if (result === 'granted') {
      showSystemNotification(sms, email)
      setSystem(true)
      toast.success('Code sent to your notifications')
    }
  }

  const code = sms?.message?.match(/\b(\d{6})\b/)?.[1]
  const Icon = email ? Mail : MessageSquareText
  const visible = !!sms && !system

  // Rendered on <body>: the login cards animate with transforms, which would trap a fixed pop-up inside them.
  return createPortal(
    <AnimatePresence>
      {visible && (
        <motion.div
          key={sms.message}
          initial={{ opacity: 0, y: -40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -30 }}
          transition={{ type: 'spring', stiffness: 320, damping: 26 }}
          className="fixed top-4 left-1/2 z-[90] w-[min(92vw,380px)] -translate-x-1/2"
          role="status"
        >
          <div className="rounded-3xl border border-line-strong bg-surface/95 p-4 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7)] backdrop-blur-xl">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-xl bg-ok-soft text-ok">
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-[13px] font-semibold text-fg">{sms.from}</div>
                <div className="text-[11px] text-muted">{email ? 'Mail · now' : 'Messages · now'}</div>
              </div>
              <span className="rounded-full border border-warn/30 bg-warn-soft px-2 py-0.5 text-[10px] font-bold tracking-wide text-warn uppercase">
                {email ? 'Simulated email' : 'Simulated SMS'}
              </span>
              <button onClick={onClose} className="grid size-7 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg" aria-label="Dismiss">
                <X className="size-4" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-fg">{sms.message}</p>

            {code && (
              <button
                onClick={() => onUse(code)}
                className="mt-3 w-full rounded-xl bg-primary py-2 text-sm font-semibold text-primary-fg transition-shadow hover:shadow-glow"
              >
                Use code {code}
              </button>
            )}
            {supported() && permission !== 'granted' && (
              <button
                onClick={allowNotifications}
                disabled={permission === 'denied'}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-line-strong py-2 text-sm font-semibold text-fg transition-colors hover:bg-surface-2 disabled:opacity-60"
              >
                <BellRing className="size-4" />
                {permission === 'denied' ? 'Notifications are blocked for this site' : 'Send it to my Windows notifications'}
              </button>
            )}
            <p className="mt-2 text-center text-[11px] text-faint">{email ? 'Local mode: no real email is sent.' : 'Local mode: no real SMS is sent.'}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
