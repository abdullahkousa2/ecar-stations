import { useLocation } from 'react-router'
import { motion } from 'motion/react'
import { Hammer } from 'lucide-react'
import { findNavItem } from '../app/navigation'
import { Card } from '../components/ui/Card'
import { Photo } from '../components/Photo'
import { photos } from '../lib/photos'
import { useT } from '../i18n'

/** Temporary screen for pages that are scheduled in a later build step. */
export default function Placeholder() {
  const t = useT()
  const { pathname } = useLocation()
  const item = findNavItem(pathname)
  const Icon = item?.icon ?? Hammer
  return (
    <Card className="relative overflow-hidden">
      <div className="absolute inset-0 opacity-25 dark:opacity-40">
        <Photo photo={photos.empty} />
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/70 to-surface/30" />
      </div>
      <div className="relative flex flex-col items-center px-6 py-20 text-center">
        <motion.div
          initial={{ scale: 0.6, opacity: 0, rotate: -12 }}
          animate={{ scale: 1, opacity: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 240, damping: 16 }}
          className="mb-5 grid size-16 place-items-center rounded-2xl border border-line bg-surface text-volt-strong shadow-card dark:text-volt"
        >
          <Icon className="size-7" />
        </motion.div>
        <h2 className="font-display text-xl font-semibold text-fg">
          {t('{page} — coming next', { page: item?.label ? t(item.label) : '' })}
        </h2>
        <p className="mt-2 max-w-md text-sm text-muted">
          {t('This screen is part of the upcoming build steps. The API behind it is already live.')}
        </p>
      </div>
    </Card>
  )
}
