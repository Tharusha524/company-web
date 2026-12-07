import { ChevronRight } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { OrbitArcs } from '@/components/brand/OrbitArcs'
import { SplitWords } from '@/components/motion/SplitWords'
import { Spotlight } from '@/components/motion/Spotlight'

export interface Crumb {
  label: string
  to?: string
}

const ease = [0.22, 1, 0.36, 1] as const

/**
 * Dark hero used at the top of every inner page (sits under the transparent header).
 * Includes breadcrumbs (with structured data) and the brand orbit motif.
 */
export function PageHero({
  eyebrow,
  title,
  text,
  crumbs = [],
  children,
  aside,
}: {
  eyebrow?: ReactNode
  title: string
  text?: string | null
  crumbs?: Crumb[]
  children?: ReactNode
  aside?: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const orbitY = useTransform(scrollYProgress, [0, 1], [0, 160])

  const allCrumbs: Crumb[] = [{ label: 'Home', to: '/' }, ...crumbs]
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: allCrumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.label,
      ...(c.to ? { item: new URL(c.to, window.location.origin).href } : {}),
    })),
  }

  return (
    <div ref={ref} className="relative -mt-20 overflow-hidden bg-navy-950 pt-20 text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-30%] right-[-10%] h-[36rem] w-[36rem] rounded-full glow text-teal-600/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-size-[64px_64px] mask-[radial-gradient(ellipse_at_70%_20%,black_10%,transparent_65%)]"
      />
      <Spotlight />
      <motion.div
        aria-hidden="true"
        style={reduce ? undefined : { y: orbitY }}
        className="will-change-transform pointer-events-none absolute -top-40 -right-56 w-[46rem] max-w-none"
      >
        <OrbitArcs tone="dark" className="w-full" />
      </motion.div>

      <div className="relative mx-auto grid max-w-(--container-content) items-center gap-12 px-6 pt-14 pb-20 lg:grid-cols-[1.25fr_1fr] lg:pt-20 lg:pb-28">
        <div>
          {crumbs.length > 0 && (
            <>
              <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
              <motion.nav
                aria-label="Breadcrumb"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5 }}
              >
                <ol className="flex flex-wrap items-center gap-1.5 text-sm text-white/55">
                  {allCrumbs.map((c, i) => (
                    <li key={c.label} className="flex items-center gap-1.5">
                      {i > 0 && <ChevronRight className="size-3.5" aria-hidden="true" />}
                      {c.to && i < allCrumbs.length - 1 ? (
                        <Link to={c.to} className="transition hover:text-teal-300">
                          {c.label}
                        </Link>
                      ) : (
                        <span aria-current="page" className="text-white/80">
                          {c.label}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </motion.nav>
            </>
          )}

          {eyebrow && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.05, ease }}
              className="mt-8"
            >
              {eyebrow}
            </motion.div>
          )}

          <h1 className="mt-5 font-display text-4xl leading-[1.06] font-extrabold tracking-tight text-balance sm:text-5xl lg:text-6xl">
            <SplitWords parts={[{ text: title }]} delay={0.1} />
          </h1>

          {text && (
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.35, ease }}
              className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70"
            >
              {text}
            </motion.p>
          )}

          {children && (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.5, ease }}
              className="mt-9 flex flex-wrap gap-3"
            >
              {children}
            </motion.div>
          )}
        </div>

        {aside && (
          <motion.div
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.9, delay: 0.3, ease }}
            className="relative hidden lg:block"
          >
            {aside}
          </motion.div>
        )}
      </div>
    </div>
  )
}

/** Small teal pill used as a hero eyebrow. */
export function HeroBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-400/10 px-4 py-1.5 text-sm font-medium text-teal-300 shadow-[0_0_30px_rgba(40,162,162,0.2)]">
      {children}
    </span>
  )
}
