import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Megaphone, Send, Sparkles, Users, UserRound, X, Zap } from 'lucide-react'
import { PageHero } from '../../components/PageHero'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Segmented, Textarea } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Avatar } from '../../components/Avatar'
import { DriverSearch } from '../../components/DriverSearch'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { photos } from '../../lib/photos'
import { longDate, time } from '../../lib/format'
import { cn } from '../../lib/cn'
import { useI18n, useT } from '../../i18n'

const ease = [0.22, 1, 0.36, 1]
// Example messages the admin can start from. Drivers receive them, so each has an
// Arabic version (station names stay as they appear in the app).
const TEMPLATES = [
  {
    label: 'Maintenance',
    title: 'Planned maintenance tonight',
    body: 'Some chargers at Damascus Downtown Hub will be offline from 01:00 to 04:00 for maintenance. Thanks for your patience!',
    titleAr: 'صيانة مجدولة الليلة',
    bodyAr: 'ستتوقف بعض الشواحن في محطة Damascus Downtown Hub عن العمل من الساعة 01:00 حتى 04:00 بسبب الصيانة. شكراً لتفهّمكم!',
  },
  {
    label: 'New station',
    title: 'A new station is open ⚡',
    body: 'Mezzeh Charging Station now offers 250 kW ultra-fast charging. Open the app to find it on the map.',
    titleAr: 'افتتاح محطة جديدة ⚡',
    bodyAr: 'أصبحت محطة Mezzeh Charging Station توفّر شحناً فائق السرعة بقدرة 250 kW. افتح التطبيق لتجدها على الخريطة.',
  },
  {
    label: 'Price change',
    title: 'Updated charging prices',
    body: 'From tomorrow, DC fast charging costs $0.40 per kWh. AC charging stays at $0.25 per kWh.',
    titleAr: 'تحديث أسعار الشحن',
    bodyAr: 'اعتباراً من الغد، تصبح تكلفة شحن DC السريع $0.40 لكل kWh، ويبقى سعر شحن AC عند $0.25 لكل kWh.',
  },
]

export default function BroadcastPage() {
  const t = useT()
  const { lang } = useI18n()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [target, setTarget] = useState('all')
  const [picked, setPicked] = useState([])
  const [confirm, setConfirm] = useState(false)
  const [flying, setFlying] = useState(0) // bumps to replay the "sent" animation

  const drivers = useQuery({
    queryKey: ['users', 'count', 'active'],
    queryFn: () => unwrap(api.get('/admin/users', { params: { status: 'active' } })).then((d) => d.users.total),
  })
  const recipients = target === 'all' ? (drivers.data ?? 0) : picked.length
  const ready = title.trim() && body.trim() && recipients > 0

  const send = useApiMutation({
    mutationFn: () =>
      unwrap(api.post('/admin/notifications', { title, body, target, ...(target === 'users' ? { user_ids: picked.map((u) => u.id) } : {}) })),
    success: (res) =>
      res.recipients === 1
        ? t('Sent to 1 driver — in-app and as a push')
        : t('Sent to {count} drivers — in-app and as a push', { count: res.recipients }),
    onSuccess: () => {
      setConfirm(false)
      setFlying((n) => n + 1)
      setTimeout(() => {
        setTitle('')
        setBody('')
        setPicked([])
      }, 1400)
    },
  })

  const addDriver = (u) => setPicked((list) => (list.some((x) => x.id === u.id) ? list : [...list, u]))

  return (
    <div className="space-y-6">
      <PageHero
        photo={photos.login}
        position="50% 45%"
        eyebrow={t('Support')}
        title={t('Send a notification')}
        description={t('Announce maintenance, new stations or price changes. Drivers see it in the app’s inbox and as a push notification on their phone.')}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="p-6">
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
              <Sparkles className="size-3.5" /> {t('Start from')}
            </span>
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                onClick={() => {
                  setTitle(lang === 'ar' ? tpl.titleAr : tpl.title)
                  setBody(lang === 'ar' ? tpl.bodyAr : tpl.body)
                }}
                className="rounded-lg border border-dashed border-line-strong px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:border-volt hover:text-fg"
              >
                {t(tpl.label)}
              </button>
            ))}
          </div>

          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault()
              if (ready) setConfirm(true)
            }}
          >
            <Input label={t('Title')} value={title} maxLength={255} onChange={(e) => setTitle(e.target.value)} error={send.errors.title} placeholder={t('Short and clear')} />
            <Textarea
              label={t('Message')}
              rows={4}
              maxLength={1000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              error={send.errors.body}
              hint={`${body.length}/1000`}
              placeholder={t('What should drivers know?')}
            />

            <Segmented
              label={t('Send to')}
              value={target}
              onChange={setTarget}
              layoutId="broadcast-target"
              options={[
                { value: 'all', label: <span className="inline-flex items-center gap-1.5"><Users className="size-3.5" /> {t('All active drivers')}</span> },
                { value: 'users', label: <span className="inline-flex items-center gap-1.5"><UserRound className="size-3.5" /> {t('Chosen drivers')}</span> },
              ]}
            />

            <AnimatePresence initial={false}>
              {target === 'users' && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div className="space-y-3 pb-1">
                    <DriverSearch onPick={addDriver} placeholder={t('Add a driver by name or phone…')} />
                    <div className="flex flex-wrap gap-2">
                      <AnimatePresence>
                        {picked.map((u) => (
                          <motion.span
                            key={u.id}
                            layout
                            initial={{ scale: 0.6, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.6, opacity: 0 }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 py-1 pe-1 ps-1 text-xs font-semibold text-fg"
                          >
                            <Avatar name={u.full_name} size={20} /> {u.full_name}
                            <button
                              type="button"
                              onClick={() => setPicked((l) => l.filter((x) => x.id !== u.id))}
                              className="rounded-full p-0.5 text-muted hover:bg-surface-3 hover:text-fg"
                              aria-label={t('Remove {name}', { name: u.full_name })}
                            >
                              <X className="size-3" />
                            </button>
                          </motion.span>
                        ))}
                      </AnimatePresence>
                      {!picked.length && <span className="text-xs text-muted">{t('No drivers chosen yet.')}</span>}
                    </div>
                    {send.errors.user_ids && <p className="text-xs text-bad">{send.errors.user_ids}</p>}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between gap-3 border-t border-line pt-5">
              <span className="text-sm text-muted">{recipients === 1 ? t('1 recipient') : t('{count} recipients', { count: recipients })}</span>
              <Button type="submit" disabled={!ready}>
                <Send className="size-4" /> {t('Review & send')}
              </Button>
            </div>
          </form>
        </Card>

        <PhonePreview title={title} body={body} flying={flying} />
      </div>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        onConfirm={() => send.mutate()}
        loading={send.isPending}
        tone="default"
        icon={Megaphone}
        title={recipients === 1 ? t('Send to 1 driver?') : t('Send to {count} drivers?', { count: recipients })}
        description={t('It can’t be recalled — it lands in each driver’s inbox and on their phone right away.')}
        confirmLabel={t('Send now')}
      />
    </div>
  )
}

/** A phone lock screen that previews the push as you type. */
function PhonePreview({ title, body, flying }) {
  const t = useT()
  const now = new Date()
  return (
    <div className="flex justify-center lg:sticky lg:top-24 lg:self-start">
      <motion.div
        initial={{ opacity: 0, y: 20, rotate: -2 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.8, ease }}
        className="relative h-[620px] w-[300px] overflow-hidden rounded-[46px] border-[10px] border-[#0b0f0d] bg-[#0b0f0d] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.8)] ring-1 ring-white/10"
      >
        <img src={photos.login.src} alt="" className="absolute inset-0 size-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/60" />
        <div className="absolute top-2 left-1/2 h-6 w-24 -translate-x-1/2 rounded-full bg-black" />
        <div className="relative pt-16 text-center text-white">
          <div className="text-sm font-medium opacity-80">{longDate(now, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
          <div className="font-display text-[64px] leading-none font-semibold tracking-tight">{time(now)}</div>
        </div>

        <div className="relative mt-8 px-3">
          <AnimatePresence mode="popLayout">
            <motion.div
              key={flying}
              initial={flying ? { y: -120, opacity: 0, scale: 0.9 } : { opacity: 0, y: 10 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20 }}
              className={cn(
                'rounded-2xl bg-white/80 p-3 text-start text-[#0c1310] shadow-lg backdrop-blur-xl',
                !title && !body && 'opacity-60',
              )}
            >
              <div className="flex items-center gap-2 text-[11px] font-semibold text-black/55">
                <span className="grid size-5 place-items-center rounded-md bg-[#0c1310] text-[#c5f24c]">
                  <Zap className="size-3" fill="currentColor" />
                </span>
                ECAR STATIONS
                <span className="ms-auto font-normal">{t('now')}</span>
              </div>
              <div className="mt-1.5 text-[13px] leading-snug font-bold" dir="auto">
                {title || t('Your title appears here')}
              </div>
              <div className="mt-0.5 line-clamp-4 text-[12.5px] leading-snug" dir="auto">
                {body || t('And the message below it, just like on a driver’s phone.')}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="absolute bottom-2 left-1/2 h-1 w-28 -translate-x-1/2 rounded-full bg-white/70" />
      </motion.div>
    </div>
  )
}
