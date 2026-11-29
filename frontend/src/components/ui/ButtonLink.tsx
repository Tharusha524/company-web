import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Magnetic } from '@/components/motion/Magnetic'

type Variant = 'primary' | 'light' | 'outline-dark' | 'outline-light' | 'navy'

const styles: Record<Variant, string> = {
  primary: 'bg-teal-600 text-white hover:bg-teal-500 shadow-[0_10px_40px_rgba(40,162,162,0.35)]',
  light: 'bg-white text-navy-900 hover:bg-teal-100 shadow-[0_8px_40px_rgba(255,255,255,0.15)]',
  navy: 'bg-navy-800 text-white hover:bg-navy-700 shadow-card',
  'outline-dark': 'border border-white/20 text-white hover:border-white/40 hover:bg-white/10',
  'outline-light': 'border border-line text-navy-800 hover:border-navy-800/30 hover:bg-white',
}

const isExternal = (to: string) => /^(https?:|mailto:|tel:|#)/.test(to)

/** Brand button rendered as a link. Internal paths use client-side routing. */
export function ButtonLink({
  to,
  children,
  variant = 'primary',
  arrow = false,
  magnetic = false,
  size = 'md',
}: {
  to: string
  children: ReactNode
  variant?: Variant
  arrow?: boolean
  magnetic?: boolean
  size?: 'md' | 'lg'
}) {
  const className = `group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-full font-semibold transition duration-300 ${
    size === 'lg' ? 'px-8 py-4 text-lg' : 'px-7 py-3.5'
  } ${styles[variant]}`

  const content = (
    <>
      {(variant === 'primary' || variant === 'navy') && (
        <span aria-hidden="true" className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      )}
      <span className="relative">{children}</span>
      {arrow && <ArrowRight aria-hidden="true" className="relative size-4 transition-transform duration-300 group-hover:translate-x-1" />}
    </>
  )

  const link = isExternal(to) ? (
    <a href={to} className={className}>
      {content}
    </a>
  ) : (
    <Link to={to} className={className}>
      {content}
    </Link>
  )

  return magnetic ? <Magnetic>{link}</Magnetic> : link
}
