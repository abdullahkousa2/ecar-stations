import { useLayoutEffect, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * Position a dropdown next to its anchor in a top-level layer (portal), so it is
 * never clipped by a parent with overflow: hidden (cards, photo headers, animated
 * sections, side panels). Flips upward when there isn't room below and follows
 * the anchor while any container scrolls or the window resizes.
 */
export function useAnchorPosition(anchorRef, open, { align = 'start', offset = 6, estimatedHeight = 300 } = {}) {
  const [pos, setPos] = useState(null)

  useLayoutEffect(() => {
    if (!open) return
    const update = () => {
      const r = anchorRef.current?.getBoundingClientRect()
      if (!r) return
      const rtl = document.documentElement.dir === 'rtl'
      const toEnd = (align === 'end') !== rtl // 'end' is the left edge in right-to-left pages
      const below = window.innerHeight - r.bottom
      const up = below < estimatedHeight && r.top > below
      setPos({
        up,
        width: r.width,
        top: up ? undefined : r.bottom + offset,
        bottom: up ? window.innerHeight - r.top + offset : undefined,
        left: toEnd ? undefined : Math.max(8, r.left),
        right: toEnd ? Math.max(8, window.innerWidth - r.right) : undefined,
        maxHeight: Math.max(160, (up ? r.top : below) - offset - 12),
      })
    }
    update()
    window.addEventListener('scroll', update, true) // capture: any scrolling container
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [anchorRef, open, align, offset, estimatedHeight])

  return pos
}

/** Renders children in the top layer, above sheets and dialogs. */
export function FloatingLayer({ children }) {
  return createPortal(children, document.body)
}

/** Inline style for a floating panel from useAnchorPosition(). */
export const floatingStyle = (pos, { matchWidth = false } = {}) =>
  pos
    ? {
        position: 'fixed',
        zIndex: 95,
        top: pos.top,
        bottom: pos.bottom,
        left: pos.left,
        right: pos.right,
        width: matchWidth ? pos.width : undefined,
        maxHeight: pos.maxHeight,
      }
    : { position: 'fixed', visibility: 'hidden' }
