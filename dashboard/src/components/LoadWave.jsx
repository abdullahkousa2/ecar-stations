import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { cn } from '../lib/cn'

// Read from the canvas itself so a locally themed parent (data-theme on a wrapper) is respected.
const cssVar = (el, name) => getComputedStyle(el).getPropertyValue(name).trim()

/**
 * A live "oscilloscope" of network load. `level` (0–1) sets the amplitude, so
 * the wave visibly grows when more vehicles are charging and flattens when idle.
 */
export function LoadWave({ level = 0.5, className, lines = 3 }) {
  const canvasRef = useRef(null)
  const levelRef = useRef(level)
  const reduce = useReducedMotion()
  levelRef.current = level

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    let w = 0
    let h = 0
    let frame = 0
    let t = 0
    let amp = 0
    let visible = true
    let volt = '#c5f24c'
    let current = '#5ee6ff'
    const readColors = () => {
      volt = cssVar(canvas, '--volt') || volt
      current = cssVar(canvas, '--surge') || current
    }
    readColors()
    const themeObserver = new MutationObserver(() => {
      readColors()
      if (reduce) draw()
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    const resize = () => {
      const r = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = r.width
      h = r.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    function draw() {
      // ease the amplitude towards the target level
      const target = 0.12 + Math.min(1, Math.max(0, levelRef.current)) * 0.88
      amp += (target - amp) * 0.04
      ctx.clearRect(0, 0, w, h)
      for (let l = 0; l < lines; l++) {
        const k = l / Math.max(lines - 1, 1)
        const grad = ctx.createLinearGradient(0, 0, w, 0)
        grad.addColorStop(0, 'transparent')
        grad.addColorStop(0.25, l === 0 ? volt : current)
        grad.addColorStop(0.75, l === 0 ? current : volt)
        grad.addColorStop(1, 'transparent')
        ctx.strokeStyle = grad
        ctx.globalAlpha = l === 0 ? 1 : 0.35 - k * 0.12
        ctx.lineWidth = l === 0 ? 2 : 1.2
        ctx.beginPath()
        for (let x = 0; x <= w; x += 3) {
          const p = x / w
          const envelope = Math.sin(p * Math.PI) // quiet at both ends
          const y =
            h / 2 +
            envelope *
              amp *
              (h * 0.36) *
              (Math.sin(p * 9 + t * (1.6 + l * 0.3) + l) * 0.6 +
                Math.sin(p * 23 - t * (2.4 - l * 0.2)) * 0.25 +
                Math.sin(p * 4 + t * 0.7) * 0.15)
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
        }
        ctx.stroke()
      }
      ctx.globalAlpha = 1
    }

    const tick = () => {
      frame = requestAnimationFrame(tick)
      if (!visible) return
      t += 0.016
      draw()
    }

    resize()
    const ro = new ResizeObserver(() => {
      resize()
      if (reduce) draw()
    })
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(canvas)

    if (reduce) {
      amp = 0.12 + levelRef.current * 0.88
      draw()
    } else tick()

    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      io.disconnect()
      themeObserver.disconnect()
    }
  }, [lines, reduce])

  return <canvas ref={canvasRef} aria-hidden className={cn('pointer-events-none block size-full', className)} />
}
