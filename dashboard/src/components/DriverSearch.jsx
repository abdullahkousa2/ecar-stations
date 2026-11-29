import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { Loader2, Search } from 'lucide-react'
import { Avatar } from './Avatar'
import { api, unwrap } from '../lib/api'
import { useDebounced } from '../lib/hooks'
import { cn } from '../lib/cn'
import { useT } from '../i18n'
import { FloatingLayer, floatingStyle, useAnchorPosition } from './ui/Floating'

/** Search EV drivers by name, phone or email and pick one (combobox). */
export function DriverSearch({ onPick, placeholder, className, dark = false }) {
  const t = useT()
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const q = useDebounced(text.trim(), 250)
  const ref = useRef(null)
  const anchorRef = useRef(null)
  const listRef = useRef(null)
  const showList = open && q.length >= 2
  const pos = useAnchorPosition(anchorRef, showList, { estimatedHeight: 320 })

  const results = useQuery({
    queryKey: ['users', 'search', q],
    queryFn: () => unwrap(api.get('/admin/users', { params: { search: q } })).then((d) => d.users.data.slice(0, 6)),
    enabled: q.length >= 2,
  })
  const list = results.data ?? []

  useEffect(() => setActive(0), [q])
  useEffect(() => {
    // The list lives in a portal, so clicks inside it are not inside `ref`.
    const close = (e) => !ref.current?.contains(e.target) && !listRef.current?.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const pick = (u) => {
    onPick(u)
    setText('')
    setOpen(false)
  }

  return (
    <div ref={ref} className={cn('relative', className)}>
      <label
        ref={anchorRef}
        className={cn(
          'flex h-10 items-center gap-2.5 rounded-xl border px-3 transition-colors focus-within:ring-4',
          dark
            ? 'border-white/15 bg-white/10 text-white backdrop-blur-md focus-within:border-white/40 focus-within:ring-white/10'
            : 'border-line-strong bg-surface focus-within:border-volt focus-within:ring-volt-soft',
        )}
      >
        {results.isFetching ? <Loader2 className="size-4 animate-spin opacity-70" /> : <Search className="size-4 opacity-70" />}
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, list.length - 1))
            if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0))
            if (e.key === 'Enter' && list[active]) {
              e.preventDefault()
              pick(list[active])
            }
            if (e.key === 'Escape') setOpen(false)
          }}
          placeholder={placeholder ?? t('Find a driver…')}
          role="combobox"
          aria-expanded={open && list.length > 0}
          aria-autocomplete="list"
          className={cn('h-full w-full bg-transparent text-sm outline-none', dark ? 'placeholder:text-white/55' : 'text-fg placeholder:text-muted/70')}
        />
      </label>
      <FloatingLayer>
      <AnimatePresence>
        {showList && (
          <motion.ul
            ref={listRef}
            role="listbox"
            style={floatingStyle(pos, { matchWidth: true })}
            initial={{ opacity: 0, y: pos?.up ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
            className="min-w-64 overflow-y-auto rounded-xl border border-line bg-surface p-1.5 text-fg shadow-[0_20px_50px_-20px_rgba(0,0,0,0.5)]"
          >
            {results.isLoading ? (
              <li className="px-3 py-3 text-sm text-muted">{t('Searching…')}</li>
            ) : list.length === 0 ? (
              <li className="px-3 py-3 text-sm text-muted">{t('No driver matches “{q}”', { q })}</li>
            ) : (
              list.map((u, i) => (
                <li
                  key={u.id}
                  role="option"
                  aria-selected={i === active}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    pick(u)
                  }}
                  className={cn('flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2', i === active && 'bg-surface-2')}
                >
                  <Avatar name={u.full_name} size={30} />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{u.full_name}</div>
                    <div className="truncate text-xs text-muted">{u.phone ?? u.email}</div>
                  </div>
                </li>
              ))
            )}
          </motion.ul>
        )}
      </AnimatePresence>
      </FloatingLayer>
    </div>
  )
}
