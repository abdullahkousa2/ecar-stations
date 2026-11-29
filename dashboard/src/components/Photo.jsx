import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '../lib/cn'
import { mirrorPosition, useI18n, useT } from '../i18n'
import { useTheme } from '../providers/ThemeProvider'

/**
 * The photo to show for the current theme. Night shots suit the dark theme; a photo with a
 * `light` variant swaps to its daylight twin in light mode (credit and crop come with it).
 */
export function useThemedPhoto(photo) {
  const { theme } = useTheme() ?? {}
  return theme === 'light' && photo?.light ? { ...photo, ...photo.light } : photo
}

/**
 * Full-bleed photo with a blur-up: the 24 px preview shows instantly, the real
 * image fades in when decoded. Switching theme cross-fades to the other photo.
 * Pass motion values in `style` for parallax.
 */
export function Photo({ photo: base, className, imgClassName, position: requested = 'center', style, zoom = true, eager = false }) {
  const photo = useThemedPhoto(base)
  const { rtl } = useI18n()
  // A daylight twin brings its own crop; the page's `position` is tuned for the night photo.
  const position = mirrorPosition(photo !== base && photo.position ? photo.position : requested, rtl)
  return (
    <div
      className={cn('absolute inset-0 overflow-hidden bg-cover bg-center', className)}
      style={{ backgroundImage: `url(${photo.blur})`, backgroundPosition: position }}
      aria-hidden={!photo.alt}
    >
      <AnimatePresence initial={false}>
        <PhotoImage
          key={photo.src}
          photo={photo}
          position={position}
          className={imgClassName}
          style={style}
          zoom={zoom}
          eager={eager}
        />
      </AnimatePresence>
    </div>
  )
}

function PhotoImage({ photo, position, className, style, zoom, eager }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <motion.img
      src={photo.src}
      alt={photo.alt}
      width={photo.width}
      height={photo.height}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={() => setLoaded(true)}
      initial={{ opacity: 0, scale: zoom ? 1.12 : 1 }}
      animate={loaded ? { opacity: 1, scale: zoom ? 1.04 : 1 } : { opacity: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.7 } }}
      transition={{ opacity: { duration: 0.8 }, scale: { duration: 2.4, ease: [0.22, 1, 0.36, 1] } }}
      className={cn('absolute inset-0 size-full object-cover', className)}
      style={{ objectPosition: position, ...style }}
    />
  )
}

export function PhotoCredit({ photo: base, className }) {
  const t = useT()
  const photo = useThemedPhoto(base)
  if (!photo?.author) return null
  return (
    <p className={cn('text-[11px] text-muted', className)}>
      {t('Photo:')}{' '}
      <a href={photo.pageUrl} target="_blank" rel="noreferrer" className="underline-offset-2 hover:text-fg hover:underline">
        {photo.author}
      </a>{' '}
      / {photo.source}
    </p>
  )
}
