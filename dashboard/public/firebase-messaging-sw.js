// Firebase Cloud Messaging service worker for the dashboard — shows pushes while the
// dashboard tab is in the background or closed. Must be served from the site root
// (http://localhost:5173/firebase-messaging-sw.js). The config below is public web config.
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js')

firebase.initializeApp({
  apiKey: 'AIzaSyDHzn0yi22hO2J6P7hM7WxtSNhYxDKddvA',
  authDomain: 'ecar-stations.firebaseapp.com',
  projectId: 'ecar-stations',
  storageBucket: 'ecar-stations.firebasestorage.app',
  messagingSenderId: '167603710576',
  appId: '1:167603710576:web:c1c62e016954e0ce7b62b5',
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
