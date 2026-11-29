import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { dget, dpost, driverToken, setDriverUnauthenticatedHandler } from './driverApi'

const DriverAuthContext = createContext(null)

/**
 * Driver sign-in follows the API:
 *   POST auth/login        → a token, or { requires_otp } when the phone still needs verifying
 *   POST auth/register     → creates the account and sends an OTP
 *   POST auth/verify-otp   → returns the token
 * status: 'loading' | 'guest' | 'authenticated'
 */
export function DriverAuthProvider({ children }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState(null)
  const [status, setStatus] = useState(driverToken.get() ? 'loading' : 'guest')
  // Local mode only: the API returns the text it would have sent by SMS (see AuthController::devSms).
  const [sms, setSms] = useState(null)

  const reset = useCallback(() => {
    driverToken.clear()
    setUser(null)
    setStatus('guest')
    queryClient.removeQueries({ queryKey: ['driver'] })
  }, [queryClient])

  useEffect(() => {
    setDriverUnauthenticatedHandler(reset)
    if (!driverToken.get()) return
    dget('/auth/me')
      .then((data) => {
        setUser(data.user)
        setStatus('authenticated')
      })
      .catch(() => reset())
  }, [reset])

  const finish = useCallback((data) => {
    driverToken.set(data.token)
    setUser(data.user)
    setStatus('authenticated')
  }, [])

  const value = useMemo(
    () => ({
      user,
      status,
      sms,
      clearSms: () => setSms(null),
      /** Returns true when an OTP is still needed, false when the driver is signed in. */
      async login(phone, password) {
        const data = await dpost('/auth/login', { phone, password })
        if (data.requires_otp) {
          setSms(data.dev_sms ?? null)
          return true
        }
        finish(data)
        return false
      },
      async register(form) {
        const data = await dpost('/auth/register', form)
        setSms(data.dev_sms ?? null)
        return data
      },
      async resendOtp(phone) {
        const data = await dpost('/auth/resend-otp', { phone })
        setSms(data?.dev_sms ?? null)
      },
      async verifyOtp(phone, otp_code) {
        finish(await dpost('/auth/verify-otp', { phone, otp_code }))
      },
      async logout() {
        await dpost('/auth/logout').catch(() => {})
        reset()
      },
    }),
    [user, status, sms, finish, reset],
  )

  return <DriverAuthContext.Provider value={value}>{children}</DriverAuthContext.Provider>
}

export const useDriverAuth = () => useContext(DriverAuthContext)
