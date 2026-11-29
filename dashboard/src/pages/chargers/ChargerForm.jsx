import { useEffect, useMemo, useState } from 'react'
import { Gauge, Hash } from 'lucide-react'
import { Sheet } from '../../components/ui/Overlay'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select, Segmented } from '../../components/ui/Field'
import { ConnectorGlyph } from '../../components/ConnectorGlyph'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { CHARGER_STATUS, EDITABLE_CHARGER_STATUS } from '../../lib/chargers'
import { useChargingTypes, useConnectors, useStationOptions } from './queries'
import { useT } from '../../i18n'

const blank = { station_id: '', charging_type_id: '', connector_id: '', code: '', power_kw: '', status: 'available' }

/** Suggested code, e.g. "DC-150-CCS", matching the naming used by the seeded chargers. */
function suggestCode(type, connector) {
  if (!type || !connector) return ''
  const plug = connector.name.toLowerCase().includes('chademo') ? 'CHA' : connector.name.toLowerCase().includes('ccs') ? 'CCS' : 'T2'
  return `${type.current}-${String(Math.round(type.power_kw)).padStart(2, '0')}-${plug}`
}

/**
 * Create or edit a charger. Picking a charging type fills in its power and
 * narrows the connectors to the same current (AC plugs for AC, DC for DC).
 */
export function ChargerForm({ open, onClose, charger, stationId }) {
  const t = useT()
  const editing = !!charger
  const types = useChargingTypes()
  const connectors = useConnectors()
  const stations = useStationOptions()
  const [form, setForm] = useState(blank)
  const [codeTouched, setCodeTouched] = useState(false)

  useEffect(() => {
    if (!open) return
    setCodeTouched(editing)
    setForm(
      charger
        ? {
            station_id: charger.station_id,
            charging_type_id: charger.charging_type_id,
            connector_id: charger.connector_id,
            code: charger.code,
            power_kw: Number(charger.power_kw),
            status: EDITABLE_CHARGER_STATUS.includes(charger.status) ? charger.status : 'available',
          }
        : { ...blank, station_id: stationId ?? '' },
    )
  }, [open, charger, stationId, editing])

  const type = types.data?.find((ty) => ty.id === Number(form.charging_type_id))
  const connectorOptions = useMemo(
    () => (connectors.data ?? []).filter((c) => c.status === 'active' && (!type || c.charging_current === type.current)),
    [connectors.data, type],
  )
  const connector = connectors.data?.find((c) => c.id === Number(form.connector_id))

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))

  const pickType = (id) => {
    const picked = types.data?.find((x) => x.id === Number(id))
    setForm((f) => {
      const keepConnector = connectors.data?.find((c) => c.id === Number(f.connector_id))?.charging_current === picked?.current
      const next = {
        ...f,
        charging_type_id: id,
        power_kw: picked ? Number(picked.power_kw) : f.power_kw,
        connector_id: keepConnector ? f.connector_id : '',
      }
      if (!codeTouched) next.code = suggestCode(picked, connectors.data?.find((c) => c.id === Number(next.connector_id)))
      return next
    })
  }
  const pickConnector = (id) => {
    setForm((f) => ({
      ...f,
      connector_id: id,
      code: codeTouched ? f.code : suggestCode(type, connectors.data?.find((c) => c.id === Number(id))),
    }))
  }

  const save = useApiMutation({
    mutationFn: (payload) =>
      editing
        ? unwrap(api.patch(`/admin/chargers/${charger.id}`, payload))
        : unwrap(api.post('/admin/chargers', payload)),
    invalidate: [['chargers'], ['station'], ['stations'], ['dashboard']],
    success: (res) => (editing ? t('{code} updated', { code: res.charger.code }) : t('{name} added', { name: res.charger.code })),
    onSuccess: onClose,
  })

  const submit = (e) => {
    e.preventDefault()
    const payload = {
      charging_type_id: Number(form.charging_type_id) || undefined,
      connector_id: Number(form.connector_id) || undefined,
      code: form.code.trim(),
      power_kw: form.power_kw === '' ? undefined : Number(form.power_kw),
      status: form.status,
    }
    if (!editing) payload.station_id = Number(form.station_id) || undefined
    save.mutate(payload)
  }

  const e = save.errors

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={editing ? t('Edit {name}', { name: charger.code }) : t('Add a charger')}
      description={
        editing ? t('Changes apply to the next session on this charger.') : t('Choose the power level and plug; the code is suggested for you.')
      }
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button type="submit" form="charger-form" loading={save.isPending}>
            {editing ? t('Save changes') : t('Add charger')}
          </Button>
        </>
      }
    >
      <form id="charger-form" onSubmit={submit} className="space-y-5" noValidate>
        {!editing && (
          <Select
            label={t('Station')}
            value={form.station_id}
            onChange={(ev) => set('station_id', ev.target.value)}
            error={e.station_id}
            disabled={!!stationId}
          >
            <option value="">{t('Choose a station…')}</option>
            {stations.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        )}

        <Select label={t('Charging type')} value={form.charging_type_id} onChange={(ev) => pickType(ev.target.value)} error={e.charging_type_id}>
          <option value="">{t('Choose a power level…')}</option>
          {['AC', 'DC'].map((current) => (
            <optgroup key={current} label={current === 'AC' ? t('AC — slower, cheaper') : t('DC — fast charging')}>
              {types.data
                ?.filter((ty) => ty.current === current)
                .map((ty) => (
                  <option key={ty.id} value={ty.id}>
                    {ty.name} · {Number(ty.power_kw)} kW
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>

        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <Select
            label={t('Connector')}
            value={form.connector_id}
            onChange={(ev) => pickConnector(ev.target.value)}
            error={e.connector_id}
            hint={type ? t('Only {current} connectors fit this charging type.', { current: type.current }) : undefined}
          >
            <option value="">{t('Choose a plug…')}</option>
            {connectorOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {t('{name} ({current}, up to {kw} kW)', { name: c.name, current: c.charging_current, kw: Number(c.max_power_kw) })}
              </option>
            ))}
          </Select>
          <div className="hidden size-[76px] place-items-center rounded-xl border border-line bg-surface-2 sm:grid">
            {connector ? <ConnectorGlyph name={connector.name} size={44} animate /> : <span className="text-xs text-muted">{t('Plug')}</span>}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={t('Code')}
            icon={Hash}
            value={form.code}
            onChange={(ev) => {
              setCodeTouched(true)
              set('code', ev.target.value.toUpperCase())
            }}
            placeholder="DC-150-CCS"
            error={e.code}
            hint={!codeTouched && form.code ? t('Suggested — edit if you like') : undefined}
          />
          <Input
            label={t('Power (kW)')}
            icon={Gauge}
            type="number"
            min="1"
            max="400"
            step="0.1"
            value={form.power_kw}
            onChange={(ev) => set('power_kw', ev.target.value)}
            error={e.power_kw}
          />
        </div>

        <Segmented
          label={t('Status')}
          value={form.status}
          onChange={(v) => set('status', v)}
          error={e.status}
          options={EDITABLE_CHARGER_STATUS.map((s) => ({ value: s, label: t(CHARGER_STATUS[s].label) }))}
        />
      </form>
    </Sheet>
  )
}
