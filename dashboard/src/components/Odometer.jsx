import { useRef } from 'react'
import { motion, useInView } from 'motion/react'
import { cn } from '../lib/cn'

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']

/**
 * Mechanical-counter number: every digit is a strip of 0–9 that rolls to its
 * new position with a spring whenever the value changes (e.g. each simulator tick).
 * `format` turns the number into the display string ("$4,064.79", "12,305.4").
 * `fast` settles in ~0.4 s — for values that change every second (live session meters).
 */
export function Odometer({ value = 0, format = (v) => Math.round(v).toLocaleString('en-US'), className, fast = false }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -10% 0px' })
  const text = format(Number(value) || 0)
  const chars = text.split('')

  return (
    <span ref={ref} dir="ltr" className={cn('tabular inline-flex overflow-hidden leading-none', className)} aria-label={text}>
      {chars.map((char, i) => {
        // Key from the right so units/tens keep their identity when the length changes.
        const key = chars.length - i
        if (!DIGITS.includes(char)) {
          return (
            <span key={`s${key}`} aria-hidden className="inline-block whitespace-pre">
              {char === ' ' ? ' ' : char}
            </span>
          )
        }
        const digit = Number(char)
        return (
          <span key={`d${key}`} aria-hidden className="relative inline-block h-[1em] overflow-hidden">
            <span className="invisible">0</span>
            <motion.span
              className="absolute inset-x-0 top-0 flex flex-col"
              initial={{ y: '0em' }}
              animate={{ y: inView ? `-${digit}em` : '0em' }}
              transition={
                fast
                  ? { type: 'spring', stiffness: 260, damping: 28 }
                  : { type: 'spring', stiffness: 90, damping: 17, mass: 0.9, delay: inView ? i * 0.035 : 0 }
              }
            >
              {DIGITS.map((d) => (
                <span key={d} className="block h-[1em] text-center">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        )
      })}
    </span>
  )
}
