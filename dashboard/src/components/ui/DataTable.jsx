import { motion } from 'motion/react'
import { Skeleton } from './Skeleton'
import { cn } from '../../lib/cn'

const ease = [0.22, 1, 0.36, 1]

/**
 * Table for API lists. columns: [{ key, header, cell: (row) => node, className, align }]
 * - rows stagger in; hovering a row lights it up; clicking/Enter calls onRowClick
 * - below `md`, rows render as stacked cards via `mobile(row)` (or the first columns)
 */
export function DataTable({ columns, rows, loading, onRowClick, mobile, empty, rowKey = (r) => r.id, dim = false, skeletonRows = 6 }) {
  if (loading) {
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: skeletonRows }, (_, i) => (
          <Skeleton key={i} className="h-12 rounded-xl" />
        ))}
      </div>
    )
  }
  if (!rows?.length) return empty ?? null

  const interactive = !!onRowClick
  const rowProps = (row) =>
    interactive
      ? {
          role: 'link',
          tabIndex: 0,
          onClick: () => onRowClick(row),
          onKeyDown: (e) => e.key === 'Enter' && onRowClick(row),
        }
      : {}

  return (
    <div className={cn('transition-opacity', dim && 'opacity-60')}>
      {/* desktop table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-start text-sm">
          <thead>
            <tr className="border-b border-line">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={cn(
                    'px-4 py-3 text-[11px] font-bold tracking-[0.12em] whitespace-nowrap text-muted uppercase first:ps-5 last:pe-5',
                    c.align === 'right' && 'text-end',
                    c.className,
                  )}
                >
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <motion.tbody initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.025 } } }}>
            {rows.map((row) => (
              <motion.tr
                key={rowKey(row)}
                variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease } } }}
                {...rowProps(row)}
                className={cn(
                  'group border-b border-line/70 transition-colors last:border-0',
                  interactive && 'cursor-pointer hover:bg-surface-2/80 focus-visible:bg-surface-2 focus-visible:outline-none',
                )}
              >
                {columns.map((c, i) => (
                  <td
                    key={c.key}
                    className={cn(
                      'px-4 py-3 align-middle first:ps-5 last:pe-5',
                      c.align === 'right' && 'text-end',
                      i === 0 && interactive && 'relative',
                      c.className,
                    )}
                  >
                    {i === 0 && interactive && (
                      <span className="absolute inset-y-2 start-0 w-[3px] origin-center scale-y-0 rounded-full bg-volt transition-transform duration-300 group-hover:scale-y-100" />
                    )}
                    {c.cell(row)}
                  </td>
                ))}
              </motion.tr>
            ))}
          </motion.tbody>
        </table>
      </div>

      {/* mobile cards */}
      <motion.ul
        initial="hidden"
        animate="show"
        variants={{ show: { transition: { staggerChildren: 0.04 } } }}
        className="divide-y divide-line md:hidden"
      >
        {rows.map((row) => (
          <motion.li
            key={rowKey(row)}
            variants={{ hidden: { opacity: 0, x: -10 }, show: { opacity: 1, x: 0, transition: { duration: 0.4, ease } } }}
            {...rowProps(row)}
            className={cn('px-4 py-3.5', interactive && 'cursor-pointer active:bg-surface-2')}
          >
            {mobile ? (
              mobile(row)
            ) : (
              <div className="space-y-1">
                {columns.slice(0, 3).map((c) => (
                  <div key={c.key}>{c.cell(row)}</div>
                ))}
              </div>
            )}
          </motion.li>
        ))}
      </motion.ul>
    </div>
  )
}
