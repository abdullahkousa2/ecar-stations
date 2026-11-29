import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Clock, MapPin, Phone, Plus, X } from 'lucide-react'
import { Sheet } from '../../components/ui/Overlay'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Field, Segmented, Textarea } from '../../components/ui/Field'
import { LocationPicker } from '../../components/map/LocationPicker'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { FACILITY_SUGGESTIONS, STATION_STATUS } from '../../lib/chargers'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

const blank = {
  name: '',
  city: 'Damascus',
  address: '',
  description: '',
  working_hours: '24/7',
  contact_info: '',
  facilities: [],
  latitude: '',
  longitude: '',
  status: 'active',
}

export function StationForm({ open, onClose, station, onSaved }) {
  const t = useT()
  const editing = !!station
  const [form, setForm] = useState(blank)

  useEffect(() => {
    if (!open) return
    setForm(
      station
        ? {
            ...blank,
            ...Object.fromEntries(Object.entries(station).filter(([k]) => k in blank).map(([k, v]) => [k, v ?? ''])),
            facilities: station.facilities ?? [],
          }
        : blank,
    )
  }, [open, station])

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  const save = useApiMutation({
    mutationFn: (payload) =>
      editing ? unwrap(api.patch(`/admin/stations/${station.id}`, payload)) : unwrap(api.post('/admin/stations', payload)),
    invalidate: [['stations'], ['station'], ['dashboard']],
    success: (res) =>
      editing ? t('{name} saved', { name: res.station.name }) : t('{name} added to the network', { name: res.station.name }),
    onSuccess: (res) => {
      onSaved?.(res.station)
      onClose()
    },
  })

  const submit = (e) => {
    e.preventDefault()
    save.mutate({
      ...form,
      latitude: form.latitude === '' ? null : Number(form.latitude),
      longitude: form.longitude === '' ? null : Number(form.longitude),
      description: form.description || null,
      contact_info: form.contact_info || null,
      working_hours: form.working_hours || null,
    })
  }

  const e = save.errors
  const locationError = e.latitude || e.longitude

  return (
    <Sheet
      open={open}
      onClose={onClose}
      width={620}
      title={editing ? t('Edit {name}', { name: station.name }) : t('Add a station')}
      description={editing ? t('Drivers see these details in the app.') : t('Place it on the map, then fill in what drivers need to know.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="station-form" loading={save.isPending}>
            {editing ? t('Save changes') : t('Add station')}
          </Button>
        </>
      }
    >
      <form id="station-form" onSubmit={submit} className="space-y-5" noValidate>
        <Input
          label={t('Station name')}
          value={form.name}
          onChange={(ev) => set('name', ev.target.value)}
          error={e.name}
          placeholder={t('e.g. Mezzeh Charging Station')}
          data-autofocus
        />

        <Field label={t('Location')} error={locationError} hint={!locationError ? t('Click the map or drag the pin.') : undefined}>
          <div className={cn('h-60 overflow-hidden rounded-xl border', locationError ? 'border-bad' : 'border-line-strong')}>
            {open && (
              <LocationPicker
                lat={form.latitude}
                lng={form.longitude}
                onChange={({ lat, lng }) => setForm((f) => ({ ...f, latitude: lat, longitude: lng }))}
              />
            )}
          </div>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('Latitude')} type="number" step="0.0000001" value={form.latitude} onChange={(ev) => set('latitude', ev.target.value)} error={e.latitude} />
          <Input label={t('Longitude')} type="number" step="0.0000001" value={form.longitude} onChange={(ev) => set('longitude', ev.target.value)} error={e.longitude} />
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
          <Input label={t('City')} value={form.city} onChange={(ev) => set('city', ev.target.value)} error={e.city} />
          <Input
            label={t('Address')}
            icon={MapPin}
            value={form.address}
            onChange={(ev) => set('address', ev.target.value)}
            error={e.address}
            placeholder={t('Street and number')}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={t('Opening hours')}
            icon={Clock}
            value={form.working_hours}
            onChange={(ev) => set('working_hours', ev.target.value)}
            error={e.working_hours}
            placeholder={t('24/7 or 06:00-23:00')}
          />
          <Input label={t('Contact')} icon={Phone} value={form.contact_info} onChange={(ev) => set('contact_info', ev.target.value)} error={e.contact_info} placeholder="+963…" />
        </div>

        <FacilitiesInput value={form.facilities} onChange={(v) => set('facilities', v)} error={e.facilities} />

        <Textarea
          label={t('Description')}
          optional
          rows={3}
          value={form.description}
          onChange={(ev) => set('description', ev.target.value)}
          error={e.description}
          placeholder={t('What makes this station useful — nearby shops, parking, access…')}
        />

        <Segmented
          label={t('Status')}
          value={form.status}
          onChange={(v) => set('status', v)}
          error={e.status}
          options={Object.entries(STATION_STATUS).map(([value, m]) => ({ value, label: t(m.label) }))}
        />
      </form>
    </Sheet>
  )
}

/** Tag input: type + Enter to add, click a suggestion, × to remove. */
function FacilitiesInput({ value, onChange, error }) {
  const t = useT()
  const [text, setText] = useState('')
  const add = (tag) => {
    const clean = tag.trim()
    if (!clean || value.some((v) => v.toLowerCase() === clean.toLowerCase())) return
    onChange([...value, clean])
    setText('')
  }
  const suggestions = FACILITY_SUGGESTIONS.filter((s) => !value.includes(s))

  return (
    <Field label={t('Facilities')} error={error}>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border border-line-strong bg-surface px-2 py-1.5 focus-within:border-volt focus-within:ring-4 focus-within:ring-volt-soft">
        <AnimatePresence initial={false}>
          {value.map((tag) => (
            <motion.span
              key={tag}
              layout
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              className="inline-flex items-center gap-1 rounded-lg bg-volt-soft py-1 pe-1 ps-2.5 text-xs font-semibold text-volt-strong dark:text-volt"
            >
              {tag}
              <button type="button" onClick={() => onChange(value.filter((v) => v !== tag))} className="rounded p-0.5 hover:bg-black/10" aria-label={t('Remove {name}', { name: tag })}>
                <X className="size-3" />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        <input
          value={text}
          onChange={(ev) => setText(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter' || ev.key === ',') {
              ev.preventDefault()
              add(text)
            }
            if (ev.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
          }}
          placeholder={value.length ? '' : t('Type and press Enter')}
          className="min-w-24 flex-1 bg-transparent px-1 text-sm text-fg outline-none placeholder:text-muted/70"
          aria-label={t('Add a facility')}
        />
      </div>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="inline-flex items-center gap-1 rounded-lg border border-dashed border-line-strong px-2 py-1 text-xs font-medium text-muted transition-colors hover:border-volt hover:text-fg"
            >
              <Plus className="size-3" /> {s}
            </button>
          ))}
        </div>
      )}
    </Field>
  )
}
