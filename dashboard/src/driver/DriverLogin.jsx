import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Lock, Phone, User } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Segmented } from '../components/ui/Field'
import { OtpInput } from '../components/OtpInput'
import { EnergyField } from '../components/EnergyField'
import { LogoMark } from '../components/Logo'
import { errorMessage, fieldErrors } from '../lib/api'
import { useDriverAuth } from './DriverAuth'
import { SimulatedSms } from './SimulatedSms'

const ease = [0.22, 1, 0.36, 1]

export default function DriverLogin() {
  const auth = useDriverAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState('login') // login | register
  const [step, setStep] = useState('form') // form | otp
  const [form, setForm] = useState({ full_name: '', phone: '', password: '', password_confirmation: '' })
  const [errors, setErrors] = useState({})
  const [banner, setBanner] = useState('')
  const [loading, setLoading] = useState(false)
  const [code, setCode] = useState('')
  const [fillKey, setFillKey] = useState(0) // remounts the code boxes when the SMS pop-up fills them

  const fillFromSms = (value) => {
    setCode(value)
    setFillKey((k) => k + 1)
    auth.clearSms()
    verify(value)
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const fail = (err) => {
    const fields = fieldErrors(err)
    setErrors(fields)
    setBanner(Object.keys(fields).length ? '' : errorMessage(err))
  }

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setErrors({})
    setBanner('')
    try {
      if (mode === 'register') {
        await auth.register(form)
        setStep('otp')
      } else {
        const needsOtp = await auth.login(form.phone, form.password)
        if (needsOtp) setStep('otp')
        else navigate('/driver', { replace: true })
      }
    } catch (err) {
      fail(err)
    } finally {
      setLoading(false)
    }
  }

  const verify = async (value) => {
    if (value.length !== 6 || loading) return
    setLoading(true)
    setBanner('')
    try {
      await auth.verifyOtp(form.phone, value)
      auth.clearSms()
      navigate('/driver', { replace: true })
    } catch (err) {
      setBanner(errorMessage(err))
      setCode('')
      setLoading(false)
    }
  }

  const resend = async () => {
    try {
      await auth.resendOtp(form.phone)
      toast.success('New code sent')
    } catch (err) {
      setBanner(errorMessage(err))
    }
  }

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-bg px-4 py-10">
      <SimulatedSms sms={auth.sms} onUse={fillFromSms} onClose={auth.clearSms} />
      <EnergyField className="opacity-70" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_20%,var(--bg)_75%)]" />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease }}
        className="beam-border relative w-full max-w-[440px] rounded-[28px]"
      >
        <div className="rounded-[27px] border border-line bg-surface/80 p-7 shadow-card backdrop-blur-xl sm:p-9">
          <div className="mb-7 flex items-center gap-2.5">
            <LogoMark />
            <div className="leading-none">
              <div className="font-display text-[15px] font-bold tracking-tight text-fg">ECar Stations</div>
              <div className="mt-1 text-[10px] font-bold tracking-[0.18em] text-muted uppercase">Driver</div>
            </div>
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {step === 'form' ? (
              <motion.form
                key="form"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.3, ease }}
                onSubmit={submit}
                className="space-y-5"
                noValidate
              >
                <header>
                  <h1 className="font-display text-[30px] leading-tight font-semibold tracking-tight text-fg">
                    {mode === 'login' ? 'Welcome back' : 'Create your account'}
                  </h1>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">
                    {mode === 'login'
                      ? 'Sign in with your phone number to find a charger, charge and pay.'
                      : 'Use your phone number. We will send a 6-digit code to verify it.'}
                  </p>
                </header>

                <Segmented
                  value={mode}
                  onChange={(v) => {
                    setMode(v)
                    setErrors({})
                    setBanner('')
                  }}
                  layoutId="driver-auth-mode"
                  options={[
                    { value: 'login', label: 'Sign in' },
                    { value: 'register', label: 'Create account' },
                  ]}
                />

                {banner && (
                  <div role="alert" className="rounded-xl border border-bad/30 bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
                    {banner}
                  </div>
                )}

                <div className="space-y-4">
                  {mode === 'register' && (
                    <Input label="Full name" icon={User} value={form.full_name} onChange={set('full_name')} error={errors.full_name} autoComplete="name" />
                  )}
                  <Input
                    label="Phone number"
                    icon={Phone}
                    placeholder="0944000003"
                    inputMode="tel"
                    autoComplete="username"
                    autoFocus
                    value={form.phone}
                    onChange={set('phone')}
                    error={errors.phone}
                  />
                  <Input
                    label="Password"
                    type="password"
                    icon={Lock}
                    placeholder="••••••••"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={form.password}
                    onChange={set('password')}
                    error={errors.password}
                  />
                  {mode === 'register' && (
                    <Input
                      label="Confirm password"
                      type="password"
                      icon={Lock}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      value={form.password_confirmation}
                      onChange={set('password_confirmation')}
                      error={errors.password_confirmation}
                    />
                  )}
                </div>

                <Button type="submit" size="lg" className="w-full" loading={loading} disabled={!form.phone || !form.password}>
                  {mode === 'login' ? 'Sign in' : 'Create account'}
                </Button>
              </motion.form>
            ) : (
              <motion.div
                key="otp"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.3, ease }}
                className="space-y-5"
              >
                <header>
                  <h1 className="font-display text-[30px] leading-tight font-semibold tracking-tight text-fg">Verify your phone</h1>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted">
                    We sent a 6-digit code to <span dir="ltr" className="font-semibold text-fg">{form.phone}</span>. It expires in 10 minutes.
                  </p>
                </header>

                <OtpInput
                  key={fillKey}
                  value={code}
                  onChange={(v) => {
                    setCode(v)
                    if (v.length === 6) verify(v)
                  }}
                  invalid={!!banner}
                  disabled={loading}
                />
                {banner && (
                  <div role="alert" className="rounded-xl border border-bad/30 bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
                    {banner}
                  </div>
                )}

                <Button size="lg" className="w-full" loading={loading} disabled={code.length !== 6} onClick={() => verify(code)}>
                  Verify and continue
                </Button>

                <div className="flex items-center justify-between text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('form')
                      setBanner('')
                    }}
                    className="inline-flex items-center gap-1.5 text-muted hover:text-fg"
                  >
                    <ArrowLeft className="size-4 rtl:-scale-x-100" /> Back
                  </button>
                  <button type="button" onClick={resend} className="font-semibold text-fg hover:text-volt-strong dark:hover:text-volt">
                    Resend code
                  </button>
                </div>

                {import.meta.env.DEV && (
                  <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-xs leading-relaxed text-muted">
                    <span className="font-semibold text-fg">Local mode:</span> there is no SMS gateway, so the text message is simulated
                    by the pop-up at the top of the screen. The code is also printed in the terminal as a green{' '}
                    <code className="rounded bg-surface-2 px-1 py-0.5 text-fg">[codes]</code> line.
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <p className="mt-7 text-center text-xs text-muted">
            Staff member?{' '}
            <Link to="/login" className="font-semibold text-fg hover:text-volt-strong dark:hover:text-volt">
              Open the staff dashboard
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
