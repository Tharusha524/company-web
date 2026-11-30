import { useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'

interface Dot {
  x: number
  y: number
  vx: number
  vy: number
  r: number
}

const LINK = 130 // px: dots closer than this are joined
const MOUSE = 170 // px: pointer reach

/**
 * Interactive particle network (canvas). Teal dots drift and link up; near the pointer they
 * are gently pulled in and their links glow. Pauses when off screen or the tab is hidden,
 * uses fewer dots on small screens, and draws one still frame for reduced motion.
 */
export function ParticleNetwork({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let w = 0
    let h = 0
    let dots: Dot[] = []
    let frame = 0
    let visible = true
    const mouse = { x: -9999, y: -9999 }

    const seed = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const rect = canvas.getBoundingClientRect()
      w = rect.width
      h = rect.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.round(Math.min(90, Math.max(26, (w * h) / 16000)))
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        r: Math.random() * 1.4 + 0.8,
      }))
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      for (let i = 0; i < dots.length; i++) {
        const a = dots[i]!
        for (let j = i + 1; j < dots.length; j++) {
          const b = dots[j]!
          const dx = a.x - b.x
          const dy = a.y - b.y
          const d2 = dx * dx + dy * dy
          if (d2 >= LINK * LINK) continue
          const near = Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y) < MOUSE
          const alpha = (1 - Math.sqrt(d2) / LINK) * (near ? 0.55 : 0.18)
          ctx.strokeStyle = near ? `rgba(125,226,222,${alpha})` : `rgba(79,192,191,${alpha})`
          ctx.lineWidth = near ? 1.1 : 0.7
          ctx.beginPath()
          ctx.moveTo(a.x, a.y)
          ctx.lineTo(b.x, b.y)
          ctx.stroke()
        }
      }
      for (const d of dots) {
        const near = Math.hypot(d.x - mouse.x, d.y - mouse.y) < MOUSE
        ctx.fillStyle = near ? 'rgba(160,240,236,0.95)' : 'rgba(79,192,191,0.6)'
        ctx.beginPath()
        ctx.arc(d.x, d.y, near ? d.r + 0.8 : d.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const step = () => {
      for (const d of dots) {
        const dx = mouse.x - d.x
        const dy = mouse.y - d.y
        const dist = Math.hypot(dx, dy)
        if (dist < MOUSE && dist > 1) {
          d.vx += (dx / dist) * 0.012
          d.vy += (dy / dist) * 0.012
        }
        d.vx *= 0.99
        d.vy *= 0.99
        // keep a gentle minimum drift
        if (Math.abs(d.vx) + Math.abs(d.vy) < 0.12) {
          d.vx += (Math.random() - 0.5) * 0.05
          d.vy += (Math.random() - 0.5) * 0.05
        }
        d.x += d.vx
        d.y += d.vy
        if (d.x < -10) d.x = w + 10
        if (d.x > w + 10) d.x = -10
        if (d.y < -10) d.y = h + 10
        if (d.y > h + 10) d.y = -10
      }
      draw()
      frame = requestAnimationFrame(step)
    }

    const start = () => {
      cancelAnimationFrame(frame)
      if (reduce) draw()
      else if (visible && !document.hidden) frame = requestAnimationFrame(step)
    }

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      mouse.x = e.clientX - rect.left
      mouse.y = e.clientY - rect.top
    }
    const onLeave = () => {
      mouse.x = -9999
      mouse.y = -9999
    }

    seed()
    start()

    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting
      start()
    })
    io.observe(canvas)
    const ro = new ResizeObserver(() => {
      seed()
      if (reduce) draw()
    })
    ro.observe(canvas)
    const onVisibility = () => start()
    document.addEventListener('visibilitychange', onVisibility)
    const host = canvas.parentElement
    host?.addEventListener('pointermove', onMove)
    host?.addEventListener('pointerleave', onLeave)

    return () => {
      cancelAnimationFrame(frame)
      io.disconnect()
      ro.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      host?.removeEventListener('pointermove', onMove)
      host?.removeEventListener('pointerleave', onLeave)
    }
  }, [reduce])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 size-full ${className}`}
    />
  )
}
