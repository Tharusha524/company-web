/**
 * Signature brand motif taken from the DIO logo: open orbit arcs, slowly rotating.
 * Each ring is its own SVG turned by a CSS animation on its wrapper, so the graphics card
 * just rotates a finished picture. (Rotating groups inside one SVG forced a full redraw of
 * the drawing on every frame.) Decorative only; still for reduced motion.
 */
export function OrbitArcs({
  className = '',
  tone = 'light',
  opacity = 1,
}: {
  className?: string
  tone?: 'light' | 'dark'
  /** Applied to each ring, not the group: a see-through group of moving layers is costly to draw. */
  opacity?: number
}) {
  const navy = tone === 'dark' ? 'rgba(255,255,255,0.14)' : 'rgba(26,56,87,0.12)'
  const positioned = /(^|\s)(absolute|fixed)(\s|$)/.test(className)
  const ring = 'absolute inset-0 size-full motion-reduce:animate-none'
  const style = opacity < 1 ? { opacity } : undefined
  return (
    <div aria-hidden="true" className={`${positioned ? '' : 'relative'} aspect-square ${className}`}>
      <svg viewBox="0 0 600 600" fill="none" style={style} className={`${ring} animate-[spin_90s_linear_infinite]`}>
        <circle cx="300" cy="300" r="270" stroke="#28A2A2" strokeWidth="2" strokeDasharray="520 1180" strokeLinecap="round" opacity="0.7" />
        <circle cx="300" cy="300" r="270" stroke={navy} strokeWidth="1" />
      </svg>
      <svg viewBox="0 0 600 600" fill="none" style={style} className={`${ring} animate-[spin_120s_linear_infinite_reverse]`}>
        <circle cx="300" cy="300" r="200" stroke="#329A9A" strokeWidth="14" strokeDasharray="300 960" strokeLinecap="round" opacity="0.35" />
        <circle cx="300" cy="300" r="200" stroke={navy} strokeWidth="1" />
      </svg>
      <svg viewBox="0 0 600 600" fill="none" style={style} className="absolute inset-0 size-full">
        <circle cx="300" cy="300" r="130" stroke={navy} strokeWidth="1" strokeDasharray="4 8" />
      </svg>
    </div>
  )
}
