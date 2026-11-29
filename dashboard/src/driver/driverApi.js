import axios from 'axios'

/**
 * The driver area has its own token and its own axios instance, so a signed-in driver
 * and a signed-in staff member can never be mixed up (the staff app uses lib/api.js).
 */
const KEY = 'ecar-driver-token'
let memoryToken = null

export const driverToken = {
  get: () => {
    try {
      return localStorage.getItem(KEY) ?? memoryToken
    } catch {
      return memoryToken
    }
  },
  set: (token) => {
    memoryToken = token
    try {
      localStorage.setItem(KEY, token)
    } catch {
      /* storage blocked, the in-memory copy keeps this tab signed in */
    }
  },
  clear: () => {
    memoryToken = null
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* ignore */
    }
  },
}

export const dapi = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  headers: { Accept: 'application/json' },
})

dapi.interceptors.request.use((config) => {
  const token = driverToken.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let onUnauthenticated = () => {}
export const setDriverUnauthenticatedHandler = (fn) => {
  onUnauthenticated = fn
}

dapi.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && driverToken.get()) {
      driverToken.clear()
      onUnauthenticated()
    }
    return Promise.reject(error)
  },
)

// Every Laravel response is { success, message, data }, these return just `data`.
export const dget = (url, params) => dapi.get(url, { params }).then((r) => r.data.data)
export const dpost = (url, body) => dapi.post(url, body).then((r) => r.data.data)
export const dput = (url, body) => dapi.put(url, body).then((r) => r.data.data)
export const ddelete = (url) => dapi.delete(url).then((r) => r.data.data)

/** Laravel paginators put the rows in `.data`; plain lists are returned as they are. */
export const rows = (value) => (Array.isArray(value) ? value : (value?.data ?? []))
