import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useT } from '../../i18n'

/** Pager for a Laravel paginator ({ current_page, last_page, from, to, total }). */
export function Pagination({ meta, onPage, className }) {
  const t = useT()
  if (!meta || meta.last_page <= 1) {
    return meta?.total ? (
      <p className={cn('text-xs text-muted', className)}>
        {t(meta.total === 1 ? '{count} result' : '{count} results', { count: meta.total })}
      </p>
    ) : null
  }
  const { current_page: page, last_page: last } = meta
  const pages = Array.from({ length: last }, (_, i) => i + 1).filter((p) => p === 1 || p === last || Math.abs(p - page) <= 1)

  return (
    <nav aria-label="Pagination" className={cn('flex flex-wrap items-center justify-between gap-3', className)}>
      <p className="text-xs text-muted">
        {t('{from}–{to} of {total}', { from: meta.from, to: meta.to, total: meta.total })}
      </p>
      <div className="flex items-center gap-1">
        <PageButton disabled={page === 1} onClick={() => onPage(page - 1)} label={t('Previous page')}>
          <ChevronLeft className="rtl:-scale-x-100 size-4" />
        </PageButton>
        {pages.map((p, i) => (
          <span key={p} className="flex items-center gap-1">
            {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-muted">…</span>}
            <PageButton active={p === page} onClick={() => onPage(p)} label={t('Page {page}', { page: p })}>
              {p}
            </PageButton>
          </span>
        ))}
        <PageButton disabled={page === last} onClick={() => onPage(page + 1)} label={t('Next page')}>
          <ChevronRight className="rtl:-scale-x-100 size-4" />
        </PageButton>
      </div>
    </nav>
  )
}

function PageButton({ children, active, disabled, onClick, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'grid h-8 min-w-8 place-items-center rounded-lg px-2 text-xs font-semibold transition-colors disabled:opacity-40',
        active ? 'bg-primary text-primary-fg' : 'text-muted hover:bg-surface-2 hover:text-fg',
      )}
    >
      {children}
    </button>
  )
}
