import { StatusBadge } from '../../components/ui/Badge'
import { useT } from '../../i18n'

/** "expired" reads better as "No-show" for staff. */
export function ReservationStatus({ status }) {
  const t = useT()
  if (status === 'expired') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-transparent bg-warn-soft px-2.5 py-0.5 text-xs font-semibold text-warn">
        <span className="size-1.5 rounded-full bg-current" /> {t('No-show')}
      </span>
    )
  }
  return <StatusBadge status={status} />
}
