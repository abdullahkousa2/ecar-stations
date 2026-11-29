import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import { cn } from '../lib/cn'

// Read from the canvas itself so a locally themed parent (data-theme on a wrapper) is respected.
const cssVar = (el, name) => getComputedStyle(el).getPropertyValue(name).trim()

/**
 * An electrical grid drawn on a canvas: faint lines that light up around the
 * cursor, with pulses of current travelling along them (lime and cyan).
 * Pauses when off-screen; draws a still frame when the OS asks for reduced motion.
 */
export function EnergyField({ className, cell = 44, density = 0.6, interactive = true }) {
  const canvasRef = useRef(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    let width = 0
    let height = 0
    let dpr = 1
    let frame = 0
    let visible = true
    let pulses = []
    const mouse = { x: -9999, y: -9999, active: false }
    let colors = { volt: '#c5f24c', current: '#5ee6ff', line: 'rgba(255,255,255,0.06)' }

    const readColors = () => {
      const dark = document.documentElement.dataset.theme === 'dark'
      colors = {
        volt: cssVar(canvas, '--volt') || '#c5f24c',
        current: cssVar(canvas, '--surge') || '#5ee6ff',
        line: dark ? 'rgba(255,255,255,0.055)' : 'rgba(12,19,16,0.07)',
        lineHot: dark ? 'rgba(197,242,76,0.28)' : 'rgba(94,154,10,0.35)',
      }
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.max(4, Math.round(((width * height) / (cell * cell * 18)) * density))
      pulses = Array.from({ length: count }, spawn)
    }

    function spawn() {
      const horizontal = Math.random() > 0.5
      const lanes = horizontal ? Math.floor(height / cell) : Math.floor(width / cell)
      const lane = (Math.floor(Math.random() * Math.max(lanes, 1)) + 1) * cell
      const dir = Math.random() > 0.5 ? 1 : -1
      const length = horizontal ? width : height
      return {
        horizontal,
        lane,
        dir,
        pos: dir > 0 ? -Math.random() * length : length + Math.random() * length,
        speed: 0.7 + Math.random() * 1.6,
        tail: 60 + Math.random() * 120,
        hue: Math.random() > 0.72 ? 'current' : 'volt',
      }
    }

    const drawGrid = () => {
      ctx.lineWidth = 1
      for (let x = cell; x < width; x += cell) {
        ctx.strokeStyle = colors.line
        ctx.beginPath()
        ctx.moveTo(x + 0.5, 0)
        ctx.lineTo(x + 0.5, height)
        ctx.stroke()
      }
      for (let y = cell; y < height; y += cell) {
        ctx.strokeStyle = colors.line
        ctx.beginPath()
        ctx.moveTo(0, y + 0.5)
        ctx.lineTo(width, y + 0.5)
        ctx.stroke()
      }
      // Cursor reveals a brighter patch of the grid + glowing nodes.
      if (interactive && mouse.active) {
        const r = 170
        const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, r)
        g.addColorStop(0, colors.lineHot)
        g.addColorStop(1, 'transparent')
        ctx.strokeStyle = g
        for (let x = cell; x < width; x += cell) {
          if (Math.abs(x - mouse.x) > r) continue
          ctx.beginPath()
          ctx.moveTo(x + 0.5, mouse.y - r)
          ctx.lineTo(x + 0.5, mouse.y + r)
          ctx.stroke()
        }
        for (let y = cell; y < height; y += cell) {
          if (Math.abs(y - mouse.y) > r) continue
          ctx.beginPath()
          ctx.moveTo(mouse.x - r, y + 0.5)
          ctx.lineTo(mouse.x + r, y + 0.5)
          ctx.stroke()
        }
        ctx.fillStyle = colors.volt
        for (let x = cell; x < width; x += cell) {
          for (let y = cell; y < height; y += cell) {
            const d = Math.hypot(x - mouse.x, y - mouse.y)
            if (d > r) continue
            ctx.globalAlpha = (1 - d / r) * 0.9
            ctx.beginPath()
            ctx.arc(x + 0.5, y + 0.5, 1.6, 0, Math.PI * 2)
            ctx.fill()
          }
        }
        ctx.globalAlpha = 1
      }
    }

    const drawPulse = (p) => {
      const head = p.pos
      const tailEnd = head - p.tail * p.dir
      const color = colors[p.hue]
      const [x1, y1, x2, y2] = p.horizontal ? [tailEnd, p.lane, head, p.lane] : [p.lane, tailEnd, p.lane, head]
      const g = ctx.createLinearGradient(x1, y1, x2, y2)
      g.addColorStop(0, 'transparent')
      g.addColorStop(1, color)
      ctx.strokeStyle = g
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x1 + 0.5, y1 + 0.5)
      ctx.lineTo(x2 + 0.5, y2 + 0.5)
      ctx.stroke()
      // glowing head
      ctx.shadowColor = color
      ctx.shadowBlur = 12
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc((p.horizontal ? head : p.lane) + 0.5, (p.horizontal ? p.lane : head) + 0.5, 1.9, 0, Math.PI * 2)
      ctx.fill()
      ctx.shadowBlur = 0
    }

    const tick = () => {
      frame = requestAnimationFrame(tick)
      if (!visible) return
      ctx.clearRect(0, 0, width, height)
      drawGrid()
      for (let i = 0; i < pulses.length; i++) {
        const p = pulses[i]
        // Pulses near the cursor get a boost — the grid "responds" to you.
        const near =
          interactive && mouse.active
            ? Math.hypot((p.horizontal ? p.pos : p.lane) - mouse.x, (p.horizontal ? p.lane : p.pos) - mouse.y) < 160
            : false
        p.pos += p.speed * p.dir * (near ? 2.4 : 1)
        const length = p.horizontal ? width : height
        if ((p.dir > 0 && p.pos - p.tail > length) || (p.dir < 0 && p.pos + p.tail < 0)) pulses[i] = spawn()
        drawPulse(p)
      }
    }

    const drawStill = () => {
      ctx.clearRect(0, 0, width, height)
      drawGrid()
      pulses.forEach((p) => {
        p.pos = Math.random() * (p.horizontal ? width : height)
        drawPulse(p)
      })
    }

    readColors()
    resize()

    const ro = new ResizeObserver(() => {
      resize()
      if (reduce) drawStill()
    })
    ro.observe(canvas)

    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting))
    io.observe(canvas)

    const themeObserver = new MutationObserver(() => {
      readColors()
      if (reduce) drawStill()
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

    const host = canvas.parentElement
    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
      mouse.active = mouse.x >= 0 && mouse.y >= 0 && mouse.x <= width && mouse.y <= height
    }
    const onLeave = () => (mouse.active = false)
    if (interactive) {
      host.addEventListener('pointermove', onMove)
      host.addEventListener('pointerleave', onLeave)
    }

    if (reduce) drawStill()
    else tick()

    return () => {
      cancelAnimationFrame(frame)
      ro.disconnect()
      io.disconnect()
      themeObserver.disconnect()
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerleave', onLeave)
    }
  }, [cell, density, interactive, reduce])

  return <canvas ref={canvasRef} aria-hidden className={cn('pointer-events-none absolute inset-0 size-full', className)} />
}
