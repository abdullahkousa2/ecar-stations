import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { cn } from '../lib/cn'

/**
 * Six single-digit boxes: auto-advance, backspace to go back, arrows to move,
 * paste (or SMS/email autofill) a whole code into any box.
 * Boxes keep their own positions, so clearing a middle box never shifts later digits.
 * `onChange` receives the digits joined (length 6 only when every box is filled).
 */
export function OtpInput({ value, onChange, length = 6, invalid = false, disabled = false, autoFocus = true }) {
  const inputs = useRef([])
  const [digits, setDigits] = useState(() => Array.from({ length }, (_, i) => value?.[i] ?? ''))

  // The parent clears the code after a wrong attempt / a resend.
  useEffect(() => {
    if (value === '') setDigits(Array(length).fill(''))
  }, [value, length])

  const commit = (next) => {
    setDigits(next)
    onChange(next.join(''))
  }

  const fillFrom = (index, text) => {
    const next = digits.slice()
    let i = index
    for (const ch of text) {
      if (i >= length) break
      next[i++] = ch
    }
    commit(next)
    inputs.current[Math.min(i, length - 1)]?.focus()
  }

  const handleChange = (index, e) => {
    const clean = e.target.value.replace(/\D/g, '')
    const inserted = e.nativeEvent?.data?.replace(/\D/g, '')

    if (!clean) {
      const next = digits.slice()
      next[index] = ''
      return commit(next)
    }
    // Typing one digit (even into a filled box) → replace this box with it.
    if (inserted && inserted.length === 1) {
      const next = digits.slice()
      next[index] = inserted
      commit(next)
      if (index < length - 1) inputs.current[index + 1]?.focus()
      return
    }
    // Paste / autofill of several digits.
    fillFrom(index, clean.length > 1 && digits[index] && clean.startsWith(digits[index]) ? clean.slice(1) : clean)
  }

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      e.preventDefault()
      const next = digits.slice()
      next[index - 1] = ''
      commit(next)
      inputs.current[index - 1]?.focus()
    }
    if (e.key === 'ArrowLeft' && index > 0) inputs.current[index - 1]?.focus()
    if (e.key === 'ArrowRight' && index < length - 1) inputs.current[index + 1]?.focus()
  }

  const handlePaste = (index, e) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '')
    if (!text) return
    e.preventDefault()
    fillFrom(index, text)
  }

  return (
    <motion.div
      role="group"
      dir="ltr"
      aria-label="6-digit verification code"
      className="flex justify-between gap-2"
      animate={invalid ? { x: [0, -8, 8, -6, 6, -2, 0] } : { x: 0 }}
      transition={{ duration: 0.45 }}
    >
      {digits.map((digit, i) => (
        <motion.input
          key={i}
          ref={(el) => (inputs.current[i] = el)}
          value={digit}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1} of ${length}`}
          aria-invalid={invalid}
          onChange={(e) => handleChange(i, e)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={(e) => handlePaste(i, e)}
          onFocus={(e) => e.target.select()}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0, scale: digit ? [1, 1.1, 1] : 1 }}
          transition={{ delay: i * 0.045, duration: 0.32 }}
          className={cn(
            'h-14 w-full min-w-0 rounded-xl border-2 bg-surface text-center font-display text-2xl font-semibold text-fg caret-volt outline-none transition-[border-color,box-shadow,background]',
            'focus:border-volt focus:bg-surface-2 focus:shadow-[0_0_0_4px_var(--volt-soft)]',
            invalid ? 'border-bad' : digit ? 'border-volt/70' : 'border-line-strong',
          )}
        />
      ))}
    </motion.div>
  )
}
