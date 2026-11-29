import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, setUnauthenticatedHandler, tokenStore, unwrap } from '../lib/api'
import { disablePush } from '../lib/push'

const AuthContext = createContext(null)

/**
 * Admin sign-in is two steps (matches the Laravel API):
 *   1. POST admin/auth/login       → the API emails a 6-digit code
 *   2. POST admin/auth/verify-2fa  → returns { user, permissions, token }
 *
 * status: 'loading' | 'guest' | 'authenticated' | 'offline'
 * ('offline' = we have a token but the server can't be reached — keep the token and offer a retry).
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState(null)
  const [permissions, setPermissions] = useState([])
  const [status, setStatus] = useState(tokenStore.get() ? 'loading' : 'guest')
  // Local mode only: the API returns the email it would have sent (see AdminAuthController::devEmail).
  const [devMessage, setDevMessage] = useState(null)

  const reset = useCallback(() => {
    tokenStore.clear()
    setUser(null)
    setPermissions([])
    setStatus('guest')
    queryClient.clear()
  }, [queryClient])

  const restore = useCallback(() => {
    if (!tokenStore.get()) return setStatus('guest')
    setStatus('loading')
    return unwrap(api.get('/admin/auth/me'))
      .then((data) => {
        setUser(data.user)
        setPermissions(data.permissions ?? [])
        setStatus('authenticated')
      })
      .catch((error) => {
        const code = error.response?.status
        if (code === 401) return // the api interceptor already cleared the token and called reset
        if (code === 403) return reset() // no longer a staff account
        setStatus('offline') // server down / network error: keep the token
      })
  }, [reset])

  useEffect(() => {
    setUnauthenticatedHandler(reset)
    restore()
  }, [reset, restore])

  // Re-check the account when the connection comes back.
  useEffect(() => {
    if (status !== 'offline') return
    window.addEventListener('online', restore)
    return () => window.removeEventListener('online', restore)
  }, [status, restore])

  /** Re-read permissions (e.g. after a 403 because a super admin changed this role). */
  const refreshPermissions = useCallback(
    () =>
      unwrap(api.get('/admin/auth/me'))
        .then((data) => {
          setUser(data.user)
          setPermissions(data.permissions ?? [])
        })
        .catch(() => {}),
    [],
  )

  const requestCode = useCallback(async (email, password) => {
    const data = await unwrap(api.post('/admin/auth/login', { email, password }))
    setDevMessage(data?.dev_email ?? null)
    return data
  }, [])

  // Verifies the code and stores the token; the returned `finish()` switches the
  // app to signed-in (the login page calls it after its success animation).
  const verifyCode = useCallback(async (email, otpCode) => {
    const data = await unwrap(api.post('/admin/auth/verify-2fa', { email, otp_code: otpCode }))
    tokenStore.set(data.token)
    return () => {
      setUser(data.user)
      setPermissions(data.permissions ?? [])
      setStatus('authenticated')
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      // Stop pushes to this browser first, while the token is still valid.
      await disablePush({ skipFirebase: true })
      await api.post('/admin/auth/logout')
    } catch {
      /* token already invalid or server down — sign out locally anyway */
    } finally {
      reset()
    }
  }, [reset])

  const value = useMemo(() => {
    const permissionSet = new Set(permissions)
    return {
      user,
      status,
      permissions,
      role: user?.roles?.[0]?.name ?? null,
      station: user?.station ?? null,
      can: (permission) => !permission || permissionSet.has(permission),
      requestCode,
      verifyCode,
      devMessage,
      clearDevMessage: () => setDevMessage(null),
      logout,
      retry: restore,
      signOutLocally: reset,
      refreshPermissions,
    }
  }, [user, status, permissions, devMessage, requestCode, verifyCode, logout, restore, reset, refreshPermissions])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
