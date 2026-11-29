import { AlertTriangle } from 'lucide-react'
import { Dialog } from './Overlay'
import { Button } from './Button'
import { useT } from '../../i18n'

/** "Are you sure?" dialog. `onConfirm` may return a promise — the button shows a spinner until it settles. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  loading,
  title,
  description,
  confirmLabel,
  tone = 'danger',
  icon = AlertTriangle,
  children,
}) {
  const t = useT()
  return (
    <Dialog
      open={open}
      onClose={loading ? () => {} : onClose}
      title={title}
      description={description}
      icon={icon}
      tone={tone}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            {t('Cancel')}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel ?? t('Confirm')}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  )
}
