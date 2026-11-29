/**
 * Slowly moving brand-coloured light behind a section, plus film grain.
 * Pure CSS (GPU transforms); frozen automatically for reduced motion.
 */
export function Aurora({ variant = 'teal', className = '' }: { variant?: 'teal' | 'navy' | 'mixed'; className?: string }) {
  const a = variant === 'navy' ? 'bg-navy-600/25' : 'bg-teal-500/20'
  const b = variant === 'teal' ? 'bg-teal-400/10' : 'bg-navy-600/30'
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div className={`absolute -top-1/4 left-[10%] h-[38rem] w-[38rem] animate-aurora rounded-full blur-[120px] motion-reduce:animate-none ${a}`} />
      <div className={`absolute -right-[10%] -bottom-1/3 h-[34rem] w-[34rem] animate-aurora rounded-full blur-[130px] [animation-delay:-8s] motion-reduce:animate-none ${b}`} />
      {variant === 'mixed' && <div className="absolute top-1/3 left-1/2 h-[24rem] w-[24rem] animate-aurora rounded-full bg-[#4f7cff]/10 blur-[110px] [animation-delay:-14s] motion-reduce:animate-none" />}
      <div className="grain absolute inset-0" />
    </div>
  )
}

/** Thin glowing divider between dark sections. */
export function GlowDivider() {
  return <div aria-hidden="true" className="mx-auto h-px max-w-(--container-content) bg-linear-to-r from-transparent via-teal-400/40 to-transparent" />
}
