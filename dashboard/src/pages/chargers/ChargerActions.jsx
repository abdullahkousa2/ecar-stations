import { useCallback, useState } from 'react'
import { CarFront, Trash2, TriangleAlert } from 'lucide-react'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { Dialog } from '../../components/ui/Overlay'
import { Button } from '../../components/ui/Button'
import { Switch, Textarea } from '../../components/ui/Field'
import { api, unwrap } from '../../lib/api'
import { useApiMutation } from '../../lib/mutations'
import { ChargerForm } from './ChargerForm'
import { useT } from '../../i18n'

/** Renders a translated sentence, wrapping its **marked** part with `wrap`. */
const rich = (text, wrap) => text.split('**').map((part, i) => (i % 2 ? wrap(part, i) : part))

const INVALIDATE = [['chargers'], ['station'], ['stations'], ['dashboard'], ['sessions']]

/**
 * All charger dialogs in one place. Returns `open(kind, charger)` plus the
 * element to render; used by the Chargers page and the station detail page.
 */
export function useChargerActions({ stationId } = {}) {
  const [state, setState] = useState({ kind: null, charger: null })
  const open = useCallback((kind, charger = null) => setState({ kind, charger }), [])
  const close = useCallback(() => setState((s) => ({ ...s, kind: null })), [])

  const element = (
    <>
      <ChargerForm
        open={state.kind === 'edit' || state.kind === 'create'}
        onClose={close}
        charger={state.kind === 'edit' ? state.charger : null}
        stationId={stationId}
      />
      <DepartDialog charger={state.charger} open={state.kind === 'depart'} onClose={close} />
      <IssueDialog charger={state.charger} open={state.kind === 'issue'} onClose={close} />
      <DeleteDialog charger={state.charger} open={state.kind === 'delete'} onClose={close} />
    </>
  )
  return { open, element }
}

function DepartDialog({ charger, open, onClose }) {
  const t = useT()
  const code = charger?.code ?? ''
  const depart = useApiMutation({
    mutationFn: () => unwrap(api.patch(`/admin/chargers/${charger.id}/confirm-departure`)),
    invalidate: INVALIDATE,
    success: t('{code} is available again', { code }),
    onSuccess: onClose,
  })
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={() => depart.mutate()}
      loading={depart.isPending}
      tone="default"
      icon={CarFront}
      title={t('Has the car left?')}
      description={rich(
        t(
          'Charging on **{code}** is finished. Confirm the vehicle has driven away so the charger becomes available for the next driver.',
          { code },
        ),
        (part, i) => (
          <b key={i} className="text-fg">
            {part}
          </b>
        ),
      )}
      confirmLabel={t('Yes, car has left')}
    />
  )
}

function IssueDialog({ charger, open, onClose }) {
  const t = useT()
  const [description, setDescription] = useState('')
  const [maintenance, setMaintenance] = useState(true)
  const report = useApiMutation({
    mutationFn: () =>
      unwrap(api.post(`/admin/chargers/${charger.id}/report-issue`, { description, set_maintenance: maintenance })),
    invalidate: [...INVALIDATE, ['tickets']],
    success: (res) => t('Ticket #{id} opened for {code}', { id: res.ticket.id, code: charger.code }),
    onSuccess: () => {
      setDescription('')
      onClose()
    },
  })
  const canSwitch = charger?.status === 'available'
  return (
    <Dialog
      open={open}
      onClose={onClose}
      icon={TriangleAlert}
      title={t('Report an issue on {code}', { code: charger?.code ?? '' })}
      description={t('This opens a support ticket for the station team.')}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('Cancel')}
          </Button>
          <Button onClick={() => report.mutate()} loading={report.isPending} disabled={!description.trim()}>
            {t('Open ticket')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Textarea
          label={t('What’s wrong?')}
          data-autofocus
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={t('e.g. The cable latch doesn’t release after charging.')}
          error={report.errors.description}
        />
        <Switch
          checked={canSwitch && maintenance}
          onChange={setMaintenance}
          disabled={!canSwitch}
          label={t('Take the charger out of use')}
          description={
            canSwitch ? t('Switches it to maintenance so no one can start a session.') : t('Only possible while the charger is available.')
          }
        />
      </div>
    </Dialog>
  )
}

function DeleteDialog({ charger, open, onClose }) {
  const t = useT()
  const remove = useApiMutation({
    mutationFn: () => unwrap(api.delete(`/admin/chargers/${charger.id}`)),
    invalidate: INVALIDATE,
    success: t('{code} deleted', { code: charger?.code ?? '' }),
    onSuccess: onClose,
  })
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      onConfirm={() => remove.mutate()}
      loading={remove.isPending}
      icon={Trash2}
      title={charger?.code ? t('Delete {name}?', { name: charger.code }) : t('Delete charger?')}
      description={t('Only chargers that were never used can be deleted. For a charger with history, set it to out of service instead.')}
      confirmLabel={t('Delete charger')}
    />
  )
}
