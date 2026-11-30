import { api } from './api'

/**
 * Browser push (Firebase Cloud Messaging) for staff.
 * Firebase is loaded on demand, so the SDK only downloads once someone uses push.
 * Works in Chrome and Firefox; Edge's push service rejects FCM web tokens.
 */
const STORAGE_KEY = 'ecar-push-token'

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}
const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY

let messagingPromise = null
function loadMessaging() {
  messagingPromise ??= (async () => {
    const [{ initializeApp, getApps }, messaging] = await Promise.all([import('firebase/app'), import('firebase/messaging')])
    if (!(await messaging.isSupported())) return null
    const app = getApps()[0] ?? initializeApp(config)
    return { instance: messaging.getMessaging(app), ...messaging }
  })()
  return messagingPromise
}

const stored = () => {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/** 'unsupported' | 'unconfigured' | 'denied' | 'enabled' | 'off' */
export function pushStatus() {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) return 'unsupported'
  if (!config.apiKey || !VAPID_KEY) return 'unconfigured'
  if (Notification.permission === 'denied') return 'denied'
  return Notification.permission === 'granted' && stored() ? 'enabled' : 'off'
}

/** Ask permission, get this browser's FCM token and register it with the API. */
export async function enablePush() {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Notifications are blocked for this site. Allow them in the browser’s site settings.')

  const m = await loadMessaging()
  if (!m) throw new Error('This browser doesn’t support web push.')

  // The worker can't read .env, so it gets the (public) web config through its URL.
  const workerConfig = new URLSearchParams(Object.entries(config).filter(([, value]) => value))
  const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${workerConfig}`)
  await navigator.serviceWorker.ready // the worker must be active before asking for a token
  const token = await m.getToken(m.instance, { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration })
  if (!token) throw new Error('Firebase did not return a token. Try Chrome or Firefox.')

  await api.post('/notifications/token', { token, platform: 'web' })
  try {
    localStorage.setItem(STORAGE_KEY, token)
  } catch {
    /* ignore */
  }
  return token
}

/** Remove this browser's token from the API (and Firebase). Safe to call when not enabled. */
export async function disablePush({ skipFirebase = false } = {}) {
  const token = stored()
  if (!token) return
  try {
    await api.delete('/notifications/token', { data: { token } })
  } catch {
    /* the token may already be gone */
  }
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
  if (!skipFirebase) {
    const m = await loadMessaging().catch(() => null)
    await m?.deleteToken(m.instance).catch(() => {})
  }
}

/** Foreground messages (tab visible) — the app shows them as toasts. Returns an unsubscribe fn. */
export async function onForegroundMessage(callback) {
  if (pushStatus() !== 'enabled') return () => {}
  const m = await loadMessaging().catch(() => null)
  if (!m) return () => {}
  return m.onMessage(m.instance, callback)
}

/** Where a notification leads inside the dashboard (same rules as the service worker). */
export function notificationRoute(n) {
  const data = n?.data ?? {}
  if (data.ticket_id) return `/tickets?id=${data.ticket_id}`
  if (n?.type === 'vehicle_overstay' || data.type === 'vehicle_overstay') return '/chargers'
  if (data.charging_session_id) return `/sessions/${data.charging_session_id}`
  return null
}
