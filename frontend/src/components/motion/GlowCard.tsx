import type { PointerEvent, ReactNode } from 'react'

/**
 * Dark card whose border lights up where the cursor is, with a soft inner glow.
 * Pure CSS variables (no re-renders); a normal card on touch screens.
 */
export function GlowCard({
  children,
  className = '',
  glow = 'rgba(79,192,191,0.55)',
  surface = 'bg-[#0f2236]',
}: {
  children: ReactNode
  className?: string
  glow?: string
  /** Background of the card body (the glow shows only around the 1px edge). */
  surface?: string
}) {
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`)
  }

  return (
    <div onPointerMove={onMove} className={`group/glow relative isolate overflow-hidden rounded-3xl bg-white/[0.08] ${className}`}>
      {/* edge glow following the cursor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/glow:opacity-100"
        style={{ background: `radial-gradient(340px circle at var(--mx, 50%) var(--my, 50%), ${glow}, transparent 45%)` }}
      />
      {/* card body */}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-px -z-10 rounded-[inherit] ${surface}`} />
      {/* soft light on the body */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-px -z-10 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover/glow:opacity-100"
        style={{ background: `radial-gradient(500px circle at var(--mx, 50%) var(--my, 50%), rgba(79,192,191,0.08), transparent 55%)` }}
      />
      {children}
    </div>
  )
}
