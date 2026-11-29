import type { ReactNode } from 'react'

/**
 * Infinite horizontal ticker. Content is duplicated once for a seamless loop;
 * pauses on hover, and is static when the visitor prefers reduced motion.
 */
export function Marquee({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`group relative flex overflow-hidden mask-[linear-gradient(to_right,transparent,black_10%,black_90%,transparent)] ${className}`}>
      <div className="flex w-max shrink-0 animate-marquee items-center group-hover:[animation-play-state:paused] motion-reduce:animate-none">
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  )
}
