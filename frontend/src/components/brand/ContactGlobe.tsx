import createGlobe from 'cobe'
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'

/** DIO's office (Hettimulla, Sri Lanka). */
const OFFICE: [number, number] = [7.2, 80.4]
// Globe angles that put Sri Lanka in front (cobe: phi = 3π/2 − longitude, theta ≈ latitude).
const PHI_HOME = (3 * Math.PI) / 2 - (OFFICE[1] * Math.PI) / 180
const THETA = (OFFICE[0] * Math.PI) / 180 + 0.05

/**
 * Interactive 3D globe pinned on Sri Lanka (WebGL via cobe, about 5 KB). Turns slowly by
 * itself, can be dragged, springs back home, and pauses when off screen. Reduced motion
 * keeps it still; without WebGL it is simply not shown.
 */
export default function ContactGlobe({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let width = canvas.offsetWidth
    let phi = PHI_HOME
    let drift = 0
    let dragX: number | null = null
    let dragOffset = 0
    let dragVel = 0
    let frame = 0
    let visible = true

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    let globe: ReturnType<typeof createGlobe>
    try {
      globe = createGlobe(canvas, {
        devicePixelRatio: dpr,
        width: width * dpr,
        height: width * dpr,
        phi,
        theta: THETA,
        dark: 1,
        diffuse: 1.2,
        mapSamples: 16000,
        mapBrightness: 5,
        mapBaseBrightness: 0.02,
        baseColor: [0.12, 0.27, 0.38],
        markerColor: [0.37, 0.86, 0.84],
        glowColor: [0.1, 0.45, 0.48],
        markers: [{ location: OFFICE, size: 0.06 }],
        markerElevation: 0.02,
        opacity: 0.95,
      })
    } catch {
      // No WebGL: hide the globe area instead of showing an empty box.
      if (canvas.parentElement) canvas.parentElement.style.display = 'none'
      return
    }

    const render = () => {
      if (dragX === null) {
        // gentle auto turn around home; spring the drag offset back
        if (!reduce) drift += 0.0025
        dragOffset += dragVel
        dragVel *= 0.92
        dragOffset *= 0.97
      }
      phi = PHI_HOME + Math.sin(drift) * 0.6 + dragOffset
      globe.update({ phi, width: width * dpr, height: width * dpr })
      frame = requestAnimationFrame(render)
    }
    const start = () => {
      cancelAnimationFrame(frame)
      if (visible && !document.hidden) frame = requestAnimationFrame(render)
    }

    const onDown = (e: PointerEvent) => {
      dragX = e.clientX
      canvas.setPointerCapture(e.pointerId)
      canvas.style.cursor = 'grabbing'
    }
    const onMove = (e: PointerEvent) => {
      if (dragX === null) return
      const delta = (e.clientX - dragX) / 160
      dragOffset += delta
      dragVel = delta
      dragX = e.clientX
    }
    const onUp = () => {
      dragX = null
      canvas.style.cursor = 'grab'
    }
    const onResize = () => {
      width = canvas.offsetWidth
    }

    canvas.addEventListener('pointerdown', onDown)
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerup', onUp)
    canvas.addEventListener('pointercancel', onUp)
    window.addEventListener('resize', onResize)
    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting
      start()
    })
    io.observe(canvas)
    const onVisibility = () => start()
    document.addEventListener('visibilitychange', onVisibility)

    // fade in once the first frame is drawn
    requestAnimationFrame(() => {
      canvas.style.opacity = '1'
    })
    start()

    return () => {
      cancelAnimationFrame(frame)
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('resize', onResize)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
      globe.destroy()
    }
  }, [reduce])

  return (
    <div className={`relative aspect-square w-full ${className}`}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Globe showing DIO Solutions in Sri Lanka"
        className="size-full cursor-grab touch-pan-y opacity-0 transition-opacity duration-1000"
      />
    </div>
  )
}
