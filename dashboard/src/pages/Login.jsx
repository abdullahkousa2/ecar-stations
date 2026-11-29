import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, BatteryCharging, Eye, EyeOff, Lock, Mail, ShieldCheck, Wallet, Zap } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { OtpInput } from '../components/OtpInput'
import { SimulatedSms } from '../driver/SimulatedSms'
import { Logo } from '../components/Logo'
import { SocRing } from '../components/SocRing'
import { Odometer } from '../components/Odometer'
import { LoadWave } from '../components/LoadWave'
import { EnergyField } from '../components/EnergyField'
import { Photo, PhotoCredit } from '../components/Photo'
import { ChargeTransition } from '../components/ChargeTransition'
import { Magnetic, Tilt } from '../motion/interactive'
import { useAuth } from '../providers/AuthProvider'
import { errorMessage, fieldErrors } from '../lib/api'
import { photos } from '../lib/photos'
import { useT } from '../i18n'

const ease = [0.22, 1, 0.36, 1]
const RESEND_SECONDS = 30

/** Render a translated sentence whose {placeholders} are React nodes (styled email, code…). */
function fill(text, nodes) {
  return text.split(/(\{\w+\})/).map((part, i) => {
    const key = part.match(/^\{(\w+)\}$/)?.[1]
    return key && key in nodes ? <Fragment key={i}>{nodes[key]}</Fragment> : part
  })
}

export default function Login() {
  const [step, setStep] = useState('credentials') // credentials → code
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  return (
    <div className="flex min-h-dvh flex-col bg-bg lg:grid lg:grid-cols-[1.08fr_1fr]">
      <HeroPanel />
      <MobileHero />

      <main className="relative flex flex-1 items-start justify-center overflow-hidden px-4 pt-6 pb-12 sm:px-8 lg:items-center lg:py-10">
        <EnergyField className="opacity-70" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_20%,var(--bg)_75%)]" />

        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.7, ease, delay: 0.15 }}
          className="beam-border relative w-full max-w-[440px] rounded-[28px]"
        >
          <div className="rounded-[27px] border border-line bg-surface/80 p-7 shadow-card backdrop-blur-xl sm:p-9">
            <StepDots step={step} />
            <AnimatePresence mode="wait" initial={false}>
              {step === 'credentials' ? (
                <CredentialsStep
                  key="credentials"
                  email={email}
                  password={password}
                  setEmail={setEmail}
                  setPassword={setPassword}
                  onSent={() => setStep('code')}
                />
              ) : (
                <CodeStep key="code" email={email} password={password} onBack={() => setStep('credentials')} />
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </main>
    </div>
  )
}

/* ---------------------------------------------------------------- steps */

const stepMotion = {
  initial: { opacity: 0, x: 28, filter: 'blur(6px)' },
  animate: { opacity: 1, x: 0, filter: 'blur(0px)', transition: { duration: 0.5, ease } },
  exit: { opacity: 0, x: -28, filter: 'blur(6px)', transition: { duration: 0.22 } },
}

function CredentialsStep({ email, password, setEmail, setPassword, onSent }) {
  const t = useT()
  const { requestCode } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState({})
  const [banner, setBanner] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!email || !password || loading) return
    setLoading(true)
    setErrors({})
    setBanner('')
    try {
      await requestCode(email, password)
      onSent()
    } catch (err) {
      const fields = fieldErrors(err)
      setErrors(fields)
      if (!Object.keys(fields).length) setBanner(errorMessage(err))
      setLoading(false)
    }
  }

  return (
    <motion.form {...stepMotion} onSubmit={submit} className="space-y-6" noValidate>
      <header>
        <h1 className="font-display text-[32px] leading-tight font-semibold tracking-tight text-fg">{t('Welcome back')}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          {t('Sign in with your staff account. We’ll email you a 6‑digit code to finish.')}
        </p>
      </header>

      <Banner message={banner} />

      <div className="space-y-4">
        <Input
          label={t('Work email')}
          type="email"
          icon={Mail}
          placeholder="you@ecarstations.test"
          autoComplete="username"
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <Input
          label={t('Password')}
          type={showPassword ? 'text' : 'password'}
          icon={Lock}
          placeholder="••••••••"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="-me-1.5 grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-fg"
              aria-label={showPassword ? t('Hide password') : t('Show password')}
              aria-pressed={showPassword}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={showPassword ? 'hide' : 'show'}
                  initial={{ opacity: 0, rotate: -40, scale: 0.6 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 40, scale: 0.6 }}
                  transition={{ duration: 0.18 }}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </motion.span>
              </AnimatePresence>
            </button>
          }
        />
      </div>

      <Magnetic strength={0.18}>
        <Button type="submit" size="lg" loading={loading} className="group w-full" disabled={!email || !password}>
          {t('Continue')}
          <ArrowRight className="rtl:-scale-x-100 size-4 transition-transform duration-300 group-hover:translate-x-1 rtl:group-hover:-translate-x-1" />
        </Button>
      </Magnetic>

      <p className="flex items-center justify-center gap-2 text-xs text-muted">
        <ShieldCheck className="size-3.5 text-volt-strong dark:text-volt" /> {t('Two-step verification protects every staff account')}
      </p>

      <p className="text-center text-xs text-muted">
        EV driver?{' '}
        <Link to="/driver/login" className="font-semibold text-fg hover:text-volt-strong dark:hover:text-volt">
          Sign in to the driver area
        </Link>
      </p>
    </motion.form>
  )
}

function CodeStep({ email, password, onBack }) {
  const t = useT()
  const { requestCode, verifyCode, devMessage, clearDevMessage } = useAuth()
  const [code, setCode] = useState('')
  const [fillKey, setFillKey] = useState(0) // remounts the code boxes when the pop-up fills them
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [shakeKey, setShakeKey] = useState(0)
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)
  const [resending, setResending] = useState(false)
  const [success, setSuccess] = useState(null) // { origin, finish }
  const busy = useRef(false)
  const buttonRef = useRef(null)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  const verify = async (value = code) => {
    if (value.length !== 6 || busy.current) return
    busy.current = true
    setLoading(true)
    setError('')
    try {
      const finish = await verifyCode(email, value)
      const r = buttonRef.current?.getBoundingClientRect()
      setSuccess({ finish, origin: r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null })
    } catch (err) {
      setError(errorMessage(err))
      setShakeKey((k) => k + 1)
      setCode('')
      setLoading(false)
      busy.current = false
    }
  }

  const resend = async () => {
    setError('')
    setResending(true)
    try {
      await requestCode(email, password)
      setCode('')
      setCooldown(RESEND_SECONDS)
      toast.success(t('New code sent'), { description: t('Your previous code no longer works.') })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setResending(false)
    }
  }

  const onChange = (value) => {
    setCode(value)
    if (error) setError('')
    if (value.length === 6) verify(value)
  }

  const onDone = useCallback(() => success?.finish(), [success])

  // "Use code" on the simulated-email pop-up (local mode): fill the boxes and verify.
  const fillFromEmail = (value) => {
    setCode(value)
    setFillKey((k) => k + 1)
    clearDevMessage()
    verify(value)
  }

  return (
    <motion.div {...stepMotion} className="space-y-6">
      <SimulatedSms sms={devMessage} onUse={fillFromEmail} onClose={clearDevMessage} />
      <header>
        <motion.div
          className="relative mb-5 grid size-12 place-items-center rounded-2xl bg-volt-soft text-volt-strong dark:text-volt"
          initial={{ scale: 0.5, rotate: -20, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 15, delay: 0.1 }}
        >
          <motion.span
            className="absolute inset-0 rounded-2xl border border-volt/50"
            animate={{ scale: [1, 1.35], opacity: [0.7, 0] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
          />
          <Mail className="size-6" />
        </motion.div>
        <h1 className="font-display text-[32px] leading-tight font-semibold tracking-tight text-fg">{t('Check your email')}</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          {fill(t('We sent a 6‑digit code to {email}. It expires in 10 minutes.'), {
            email: (
              <span dir="ltr" className="font-semibold [overflow-wrap:anywhere] text-fg">
                {email}
              </span>
            ),
          })}
        </p>
      </header>

      <div key={shakeKey}>
        <OtpInput key={fillKey} value={code} onChange={onChange} invalid={!!error} disabled={loading} />
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-surface-3">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-surge to-volt"
            animate={{ width: `${(code.length / 6) * 100}%` }}
            transition={{ type: 'spring', stiffness: 200, damping: 24 }}
          />
        </div>
      </div>
      <Banner message={error} />

      <Button
        ref={buttonRef}
        size="lg"
        className="w-full"
        loading={loading}
        disabled={code.length !== 6}
        onClick={() => verify()}
      >
        {t('Verify and sign in')}
      </Button>

      <div className="flex items-center justify-between gap-3 text-sm">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-lg text-muted transition-colors hover:text-fg"
        >
          <ArrowLeft className="rtl:-scale-x-100 size-4" /> {t('Different account')}
        </button>
        <button
          type="button"
          onClick={resend}
          disabled={cooldown > 0 || resending}
          className="rounded-lg font-semibold text-fg transition-colors hover:text-volt-strong disabled:font-medium disabled:text-muted dark:hover:text-volt"
        >
          {resending ? t('Sending…') : cooldown > 0 ? t('Resend in {seconds}s', { seconds: cooldown }) : t('Resend code')}
        </button>
      </div>

      {import.meta.env.DEV && (
        <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-xs leading-relaxed text-muted">
          <span className="font-semibold text-fg">{t('Local mode:')}</span>{' '}
          {fill(t('emails aren’t sent. The code is the last line of the Laravel log — run {command} in {path}.'), {
            command: (
              <code dir="ltr" className="rounded bg-surface-2 px-1 py-0.5 text-fg">
                Get-Content storage\logs\laravel.log -Tail 1
              </code>
            ),
            path: (
              <code dir="ltr" className="rounded bg-surface-2 px-1 py-0.5 text-fg">
                D:\backend-project\backend
              </code>
            ),
          })}
        </p>
      )}

      {success && <ChargeTransition origin={success.origin} onDone={onDone} />}
    </motion.div>
  )
}

/* ---------------------------------------------------------------- pieces */

function Banner({ message }) {
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden"
        >
          <div role="alert" className="rounded-xl border border-bad/30 bg-bad-soft px-4 py-3 text-sm font-medium text-bad">
            {message}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function StepDots({ step }) {
  const t = useT()
  const index = step === 'credentials' ? 0 : 1
  return (
    <div className="mb-8 flex items-center gap-3 text-xs font-bold tracking-[0.14em] text-muted uppercase">
      <div className="flex gap-1.5">
        {[0, 1].map((i) => (
          <motion.span
            key={i}
            className="h-1.5 rounded-full"
            animate={{ width: i === index ? 28 : 8, backgroundColor: i <= index ? 'var(--volt)' : 'var(--line-strong)' }}
            transition={{ duration: 0.45, ease }}
          />
        ))}
      </div>
      {t('Step {step} of {total}', { step: index + 1, total: 2 })}
    </div>
  )
}

/* ---------------------------------------------------------------- hero */

const highlights = [
  { icon: Zap, label: 'Up to 150 kW DC fast charging' },
  { icon: BatteryCharging, label: 'Live SOC every 10 seconds' },
  { icon: Wallet, label: 'Wallet · Cash · Stripe' },
]

const headline = ['Every charger.', 'Every session.']

function HeroPanel() {
  const t = useT()
  const photo = photos.login
  // Cursor position over the panel, -0.5 … 0.5, smoothed by springs → parallax layers.
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const sx = useSpring(mx, { stiffness: 60, damping: 18 })
  const sy = useSpring(my, { stiffness: 60, damping: 18 })
  const photoX = useTransform(sx, (v) => v * -28)
  const photoY = useTransform(sy, (v) => v * -20)
  const widgetX = useTransform(sx, (v) => v * 22)
  const widgetY = useTransform(sy, (v) => v * 16)

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    mx.set((e.clientX - r.left) / r.width - 0.5)
    my.set((e.clientY - r.top) / r.height - 0.5)
  }

  return (
    <aside
      onPointerMove={onMove}
      onPointerLeave={() => {
        mx.set(0)
        my.set(0)
      }}
      data-theme="dark"
      className="hero-surface hero-text relative m-3 hidden overflow-hidden rounded-[28px] lg:block"
    >
      {/* Dark fade behind the text in both themes; the photo switches to its daylight twin in light mode. */}
      <motion.div className="absolute -inset-8" style={{ x: photoX, y: photoY }}>
        <Photo photo={photo} position="50% 62%" eager />
      </motion.div>
      <div className="hero-scrim absolute inset-0" />

      {/* floating live telemetry, on its own parallax layer */}
      <motion.div className="absolute top-[11%] end-[7%] z-10" style={{ x: widgetX, y: widgetY }}>
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.9, duration: 0.8, ease }}
        >
          <motion.div animate={{ y: [0, -8, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
            <Tilt max={10} className="rounded-3xl">
              <TelemetryWidget />
            </Tilt>
          </motion.div>
        </motion.div>
      </motion.div>

      <div className="relative flex h-full flex-col justify-between p-10 xl:p-12">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease }}>
          <Logo />
        </motion.div>

        <div className="max-w-xl">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6, ease }}
            className="hero-chip mb-6 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold text-fg backdrop-blur-md"
          >
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-volt opacity-70" />
              <span className="relative size-2 rounded-full bg-volt" />
            </span>
            {t('Network online')}
          </motion.div>

          <h2 className="font-display text-[46px] leading-[1.02] font-semibold tracking-tight text-fg xl:text-[58px]">
            {headline.map((line, i) => (
              <span key={line} className="block overflow-hidden pb-1">
                <motion.span
                  className="block"
                  initial={{ y: '105%' }}
                  animate={{ y: '0%' }}
                  transition={{ delay: 0.3 + i * 0.12, duration: 0.9, ease }}
                >
                  {t(line)}
                </motion.span>
              </span>
            ))}
            <span className="block overflow-hidden pb-1">
              <motion.span
                className="text-energy block"
                initial={{ y: '105%' }}
                animate={{ y: '0%' }}
                transition={{ delay: 0.54, duration: 0.9, ease }}
              >
                {t('One live view.')}
              </motion.span>
            </span>
          </h2>

          <div className="mt-8 flex flex-wrap gap-2.5">
            {highlights.map(({ icon: Icon, label }, i) => (
              <motion.div
                key={label}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.85 + i * 0.1, duration: 0.5, ease }}
                whileHover={{ y: -3 }}
                className="hero-chip flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-[13px] font-medium text-fg backdrop-blur-md"
              >
                <Icon className="size-4 text-volt" />
                {t(label)}
              </motion.div>
            ))}
          </div>

          <PhotoCredit photo={photo} className="mt-10 text-fg/80" />
        </div>
      </div>
    </aside>
  )
}

/** A self-running demo of the live-session card, floating over the hero photo. */
function TelemetryWidget() {
  const t = useT()
  const [soc, setSoc] = useState(34)
  const [kw, setKw] = useState(142)
  useEffect(() => {
    const id = setInterval(() => {
      setSoc((s) => (s >= 80 ? 34 : Math.min(80, s + 2 + Math.round(Math.random() * 3))))
      setKw(136 + Math.round(Math.random() * 12))
    }, 1600)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="w-[300px] rounded-3xl border border-line bg-surface/85 p-5 text-fg shadow-[0_30px_80px_-30px_rgba(0,0,0,0.55)] backdrop-blur-2xl">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[11px] font-bold tracking-[0.14em] text-muted uppercase">{t('Bay 2 · DC')}</div>
          <div className="mt-0.5 font-display text-[15px] font-semibold">Ioniq 6 · Long Range</div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-volt-soft px-2.5 py-1 text-[11px] font-bold text-volt-strong">
          <span className="size-1.5 animate-pulse rounded-full bg-volt" /> {t('Charging')}
        </span>
      </div>
      <div className="mt-4 flex items-center gap-4">
        <SocRing value={soc} target={80} size={104} stroke={8} charging />
        <div className="space-y-3">
          <div>
            <div className="text-[10px] font-bold tracking-[0.14em] text-muted uppercase">{t('Power')}</div>
            <div className="font-display text-2xl font-semibold">
              <Odometer value={kw} /> <span className="text-sm text-muted">kW</span>
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-[0.14em] text-muted uppercase">{t('Auto-stop')}</div>
            <div className="text-sm font-semibold text-fg/85">{t('at 80 % SOC')}</div>
          </div>
        </div>
      </div>
      <div className="mt-4 h-10">
        <LoadWave level={0.7} lines={2} />
      </div>
    </div>
  )
}

function MobileHero() {
  const t = useT()
  const photo = photos.login
  return (
    <div data-theme="dark" className="hero-surface hero-text relative mx-3 mt-3 h-52 overflow-hidden rounded-[24px] lg:hidden">
      <Photo photo={photo} position="50% 62%" eager />
      <div className="hero-scrim absolute inset-0" />
      <div className="relative flex h-full flex-col justify-between p-5">
        <Logo />
        <div>
          <p className="font-display text-2xl leading-tight font-semibold text-fg">
            {t('Every charger.')} <span className="text-energy">{t('One live view.')}</span>
          </p>
          <PhotoCredit photo={photo} className="mt-1 text-fg/80" />
        </div>
      </div>
    </div>
  )
}
