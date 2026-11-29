import { useEffect, useRef } from 'react'
import { useRichPointerEffects } from './usePointerFine'

/**
 * A soft brand-coloured light that follows the cursor inside its parent section.
 * Uses CSS variables updated in requestAnimationFrame — no React re-renders.
 */
export function Spotlight({ color = 'rgba(40,162,162,0.18)', size = 640 }: { color?: string; size?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const enabled = useRichPointerEffects()

  useEffect(() => {
    const el = ref.current
    const parent = el?.parentElement
    if (!enabled || !el || !parent) return

    let frame = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const r = parent.getBoundingClientRect()
        el.style.setProperty('--x', `${e.clientX - r.left}px`)
        el.style.setProperty('--y', `${e.clientY - r.top}px`)
        el.style.opacity = '1'
      })
    }
    const onLeave = () => (el.style.opacity = '0')

    parent.addEventListener('pointermove', onMove)
    parent.addEventListener('pointerleave', onLeave)
    return () => {
      cancelAnimationFrame(frame)
      parent.removeEventListener('pointermove', onMove)
      parent.removeEventListener('pointerleave', onLeave)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-500"
      style={{ background: `radial-gradient(${size}px circle at var(--x, 50%) var(--y, 30%), ${color}, transparent 60%)` }}
    />
  )
}
