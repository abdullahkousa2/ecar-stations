import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { setFormatLocale } from '../lib/format'

/**
 * Tiny i18n: English text is the key, Arabic dictionaries live in ./ar/*.js
 * (one file per area, merged here). t('Stations') → 'المحطات'.
 * Placeholders: t('{count} vehicles charging now', { count: 3 }).
 * Anything without a translation falls back to English (and is listed in
 * window.__i18nMissing during development, so gaps are easy to find).
 */
const modules = import.meta.glob('./ar/*.js', { eager: true })
const AR = Object.assign({}, ...Object.values(modules).map((m) => m.default))

const I18nContext = createContext(null)
const missing = new Set()
if (import.meta.env.DEV && typeof window !== 'undefined') window.__i18nMissing = missing

function interpolate(text, vars) {
  return vars ? text.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`)) : text
}

export function translate(lang, text, vars) {
  if (typeof text !== 'string') return text
  if (lang !== 'ar') return interpolate(text, vars)
  const hit = AR[text]
  if (hit === undefined && import.meta.env.DEV) missing.add(text)
  return interpolate(hit ?? text, vars)
}

const readLang = () => (document.documentElement.lang === 'ar' ? 'ar' : 'en')

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const l = readLang()
    setFormatLocale(l)
    return l
  })

  const setLang = useCallback((next) => {
    const html = document.documentElement
    html.lang = next
    html.dir = next === 'ar' ? 'rtl' : 'ltr'
    setFormatLocale(next)
    try {
      localStorage.setItem('ecar-lang', next)
    } catch {
      /* ignore */
    }
    setLangState(next)
  }, [])

  const value = useMemo(
    () => ({
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      rtl: lang === 'ar',
      setLang,
      toggle: () => setLang(lang === 'ar' ? 'en' : 'ar'),
      t: (text, vars) => translate(lang, text, vars),
    }),
    [lang, setLang],
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useI18n = () => useContext(I18nContext)
/** Shorthand: const t = useT() */
export const useT = () => useContext(I18nContext).t

/** For code outside React render (toasts in callbacks, helpers). */
export const tNow = (text, vars) => translate(readLang(), text, vars)

/** Mirror a CSS object-position horizontally in RTL ("70% 55%" → "30% 55%"). */
export function mirrorPosition(position, rtl) {
  if (!rtl || !position) return position
  const [x, ...rest] = position.split(' ')
  const n = parseFloat(x)
  return Number.isNaN(n) || !x.endsWith('%') ? position : [`${100 - n}%`, ...rest].join(' ')
}
