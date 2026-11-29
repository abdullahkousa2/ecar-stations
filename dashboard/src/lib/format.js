const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const usdCompact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const num = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

// Dates follow the UI language; numbers and money stay in Western digits in both
// languages (they roll in the Odometer and read the same for every staff member).
// 'ar-SY' gives the Levantine month names used in Syria (أيلول، تشرين الأول…).
let LOCALE = 'en'
export const setFormatLocale = (lang) => (LOCALE = lang === 'ar' ? 'ar' : 'en')
const dateLocale = () => (LOCALE === 'ar' ? 'ar-SY-u-nu-latn' : 'en-GB')

export const money = (v) => usd.format(Number(v ?? 0))
export const moneyCompact = (v) => usdCompact.format(Number(v ?? 0))
export const number = (v) => num.format(Number(v ?? 0))
export const kwh = (v) => `${num.format(Number(v ?? 0))} kWh`

export function dateTime(v) {
  if (!v) return '—'
  return new Date(v).toLocaleString(dateLocale(), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function date(v) {
  if (!v) return '—'
  return new Date(v).toLocaleDateString(dateLocale(), { day: '2-digit', month: 'short', year: 'numeric' })
}

export function duration(minutes) {
  const m = Math.round(Number(minutes ?? 0))
  const [min, h] = LOCALE === 'ar' ? ['د', 'س'] : ['min', 'h']
  if (m < 60) return `${m} ${min}`
  return `${Math.floor(m / 60)} ${h} ${m % 60} ${min}`
}

export function relative(v) {
  if (!v) return '—'
  const diff = (Date.now() - new Date(v).getTime()) / 1000
  const rtf = new Intl.RelativeTimeFormat(LOCALE === 'ar' ? 'ar' : 'en', { numeric: 'auto' })
  if (Math.abs(diff) < 60) return LOCALE === 'ar' ? 'الآن' : 'just now'
  if (Math.abs(diff) < 3600) return rtf.format(-Math.round(diff / 60), 'minute')
  if (Math.abs(diff) < 86400) return rtf.format(-Math.round(diff / 3600), 'hour')
  return rtf.format(-Math.round(diff / 86400), 'day')
}

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')

export const titleCase = (s = '') => s.replace(/[_-]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export function time(v) {
  if (!v) return '—'
  return new Date(v).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) // 24 h, Western digits in both languages
}

/** "2 h 05 min" style from seconds, for live counters. */
export function clock(seconds) {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}

/** Localised date parts for headers (e.g. "Wednesday 30 September" / "الأربعاء 30 أيلول"). */
export const longDate = (v = Date.now(), opts = { weekday: 'long', day: 'numeric', month: 'long' }) =>
  new Date(v).toLocaleDateString(dateLocale(), opts)
