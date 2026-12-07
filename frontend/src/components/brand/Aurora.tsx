/**
 * Soft brand-coloured light behind a section.
 * Deliberately still: drifting glows (and a grain overlay on top) turned every section into
 * a stack of large moving layers, which made scrolling stutter on ordinary laptops.
 */
export function Aurora({ variant = 'teal', className = '' }: { variant?: 'teal' | 'navy' | 'mixed'; className?: string }) {
  const a = variant === 'navy' ? 'text-navy-600/25' : 'text-teal-500/20'
  const b = variant === 'teal' ? 'text-teal-400/10' : 'text-navy-600/30'
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div className={`glow absolute -top-1/4 left-[10%] h-[38rem] w-[38rem] ${a}`} />
      <div className={`glow absolute -right-[10%] -bottom-1/3 h-[34rem] w-[34rem] ${b}`} />
      {variant === 'mixed' && <div className="glow absolute top-1/3 left-1/2 h-[24rem] w-[24rem] text-[#4f7cff]/10" />}
    </div>
  )
}

/** Thin glowing divider between dark sections. */
export function GlowDivider() {
  return <div aria-hidden="true" className="mx-auto h-px max-w-(--container-content) bg-linear-to-r from-transparent via-teal-400/40 to-transparent" />
}
