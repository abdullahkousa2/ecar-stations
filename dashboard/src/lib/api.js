import axios from 'axios'
import { tNow } from '../i18n'

const TOKEN_KEY = 'ecar-token'
let memoryToken = null // used when localStorage is blocked (private mode, strict settings)

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY) ?? memoryToken
    } catch {
      return memoryToken
    }
  },
  set: (token) => {
    memoryToken = token
    try {
      localStorage.setItem(TOKEN_KEY, token)
    } catch {
      /* storage blocked — the in-memory copy keeps this tab signed in */
    }
  },
  clear: () => {
    memoryToken = null
    try {
      localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* ignore */
    }
  },
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Called by AuthProvider so an expired token anywhere sends the user back to login.
let onUnauthenticated = () => {}
export const setUnauthenticatedHandler = (fn) => {
  onUnauthenticated = fn
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && tokenStore.get()) {
      tokenStore.clear()
      onUnauthenticated()
    }
    return Promise.reject(error)
  },
)

/** Every Laravel response is { success, message, data } — return just `data`. */
export const unwrap = (promise) => promise.then((res) => res.data.data)

/** True when the API could not be reached at all (server down, proxy 502/503/504, offline). */
export function isUnreachable(error) {
  const status = error?.response?.status
  if (!error?.response) return true
  return [502, 503, 504].includes(status) && !error.response.data?.message
}

/** Human-readable message from an API error (validation → first field error). */
export function errorMessage(error, fallback = tNow('Something went wrong. Please try again.')) {
  if (isUnreachable(error)) return tNow('Can’t reach the server. Check that Laravel is running, then try again.')
  const { status, data: body, headers } = error.response
  if (status === 429) {
    const wait = Number(headers?.['retry-after'])
    return wait > 0
      ? tNow('Too many attempts. Please wait {seconds} s and try again.', { seconds: wait })
      : tNow('Too many attempts. Please wait a minute and try again.')
  }
  const fieldErrors = body?.errors && !Array.isArray(body.errors) && Object.values(body.errors).flat()
  return tNow(fieldErrors?.[0] || body?.message || fallback)
}

/** Field → first message map, for showing errors under inputs. */
export function fieldErrors(error) {
  const errors = error?.response?.data?.errors
  if (!errors || Array.isArray(errors)) return {}
  return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v[0]]))
}
