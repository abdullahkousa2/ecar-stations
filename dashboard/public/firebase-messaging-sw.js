// Firebase Cloud Messaging service worker for the dashboard: shows pushes while the
// dashboard tab is in the background or closed. Must be served from the site root
// (http://localhost:5173/firebase-messaging-sw.js).
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js')

// The Firebase web config comes from dashboard/.env and is passed in this worker's URL when
// src/lib/push.js registers it, so no key is written in this file.
const params = new URL(self.location.href).searchParams
firebase.initializeApp({
  apiKey: params.get('apiKey'),
  authDomain: params.get('authDomain'),
  projectId: params.get('projectId'),
  storageBucket: params.get('storageBucket'),
  messagingSenderId: params.get('messagingSenderId'),
  appId: params.get('appId'),
})

// Messages with a "notification" payload are displayed automatically by the SDK.
firebase.messaging()

// Clicking a notification opens the matching dashboard page.
const routeFor = (data = {}) => {
  if (data.ticket_id) return `/tickets?id=${data.ticket_id}`
  if (data.type === 'vehicle_overstay') return '/chargers'
  if (data.charging_session_id) return `/sessions/${data.charging_session_id}`
  return '/'
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const data = event.notification.data?.FCM_MSG?.data ?? event.notification.data ?? {}
  const url = new URL(routeFor(data), self.location.origin).href
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((tabs) => {
      const tab = tabs.find((t) => t.url.startsWith(self.location.origin))
      return tab ? tab.focus().then(() => tab.navigate(url)) : clients.openWindow(url)
    }),
  )
})
