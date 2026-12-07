import { Sparkles, type LucideIcon } from 'lucide-react'
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { useRef } from 'react'
import { DashboardMockup } from '@/components/brand/DashboardMockup'
import { OrbitArcs } from '@/components/brand/OrbitArcs'
import { ParticleNetwork } from '@/components/brand/ParticleNetwork'
import { Marquee } from '@/components/motion/Marquee'
import { KineticHeadline } from '@/components/motion/KineticHeadline'
import { Spotlight } from '@/components/motion/Spotlight'
import { TiltCard } from '@/components/motion/TiltCard'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { ICONS } from '@/components/ui/icons'
import type { Cta, ProductSummary } from '@/types/content'

const ease = [0.22, 1, 0.36, 1] as const

const CHIP_POSITIONS = ['-top-6 -left-24', '-top-10 -right-20', 'top-1/2 -right-48', 'bottom-32 -left-44']

function FloatingChip({
  icon: Icon,
  label,
  className,
  delay,
}: {
  icon: LucideIcon
  label: string
  className: string
  delay: number
}) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0, scale: 0.8, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.7, delay, ease }}
      className={`absolute z-10 hidden xl:block ${className}`}
    >
      <div
        className="flex animate-float items-center gap-2.5 rounded-xl border border-white/10 bg-navy-900/90 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap text-white shadow-xl shadow-navy-950/50 motion-reduce:animate-none"
        style={{ animationDelay: `${delay}s` }}
      >
        <span className="grid size-7 place-items-center rounded-lg bg-teal-500/20 text-teal-400">
          <Icon className="size-4" />
        </span>
        {label}
      </div>
    </motion.div>
  )
}

export interface HeroContent {
  eyebrow: string | null
  headlineStart: string
  headlineHighlight: string
  text: string | null
  primary: Cta | null
  secondary: Cta | null
}

export function HomeHero({
  content,
  products,
  tickerItems,
}: {
  content: HeroContent
  products: ProductSummary[]
  tickerItems: string[]
}) {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const orbitY = useTransform(scrollYProgress, [0, 1], [0, 220])
  const orbitRotate = useTransform(scrollYProgress, [0, 1], [0, 25])
  const glowY = useTransform(scrollYProgress, [0, 1], [0, 120])
  const textY = useTransform(scrollYProgress, [0, 0.6], [0, 80])
  const textOpacity = useTransform(scrollYProgress, [0, 0.55], [1, 0])
  const dashY = useSpring(useTransform(scrollYProgress, [0, 1], [0, -90]), { stiffness: 80, damping: 20 })

  const chips = products.slice(0, 4)

  return (
    <div ref={ref} className="relative -mt-20 overflow-hidden bg-navy-950 pt-20 text-white">
      <motion.div
        aria-hidden="true"
        style={reduce ? undefined : { y: glowY }}
        className="will-change-transform pointer-events-none absolute top-[-25%] left-1/2 h-[46rem] w-[46rem] -translate-x-1/2 rounded-full glow text-teal-600/25"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 -left-40 h-[30rem] w-[30rem] rounded-full glow text-navy-600/30"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-size-[64px_64px] mask-[radial-gradient(ellipse_at_50%_30%,black_20%,transparent_70%)]"
      />
      <ParticleNetwork className="mask-[radial-gradient(ellipse_at_50%_35%,black_25%,transparent_75%)] opacity-80" />
      <Spotlight />

      <section
        aria-labelledby="hero-title"
        className="relative mx-auto max-w-(--container-content) px-6 pt-16 pb-28 text-center lg:pt-24"
      >
        <motion.div
          aria-hidden="true"
          style={reduce ? undefined : { y: orbitY, rotate: orbitRotate }}
          className="will-change-transform pointer-events-none absolute top-0 left-1/2 w-[56rem] max-w-none -translate-x-1/2"
        >
          <OrbitArcs tone="dark" opacity={0.9} className="w-full" />
        </motion.div>

        <motion.div style={reduce ? undefined : { y: textY, opacity: textOpacity }} className="will-change-transform relative">
          {content.eyebrow && (
            <motion.p
              initial={{ opacity: 0, y: 12, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.6, ease }}
              className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-400/10 px-4 py-1.5 text-sm font-medium text-teal-300 shadow-[0_0_30px_rgba(40,162,162,0.25)]"
            >
              <Sparkles className="size-4" aria-hidden="true" /> {content.eyebrow}
            </motion.p>
          )}

          <h1
            id="hero-title"
            className="mx-auto mt-8 max-w-4xl font-display text-[2.6rem] leading-[1.04] font-extrabold tracking-tight sm:text-6xl lg:text-[5.25rem]"
          >
            <KineticHeadline
              delay={0.15}
              parts={[{ text: content.headlineStart }, { text: content.headlineHighlight, highlight: true }]}
            />
          </h1>

          {content.text && (
            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.55, ease }}
              className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-white/70"
            >
              {content.text}
            </motion.p>
          )}

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.7, ease }}
            className="mt-10 flex flex-wrap justify-center gap-3"
          >
            {content.primary && (
              <ButtonLink to={content.primary.url} variant="light" arrow magnetic>
                {content.primary.label}
              </ButtonLink>
            )}
            {content.secondary && (
              <ButtonLink to={content.secondary.url} variant="outline-dark">
                {content.secondary.label}
              </ButtonLink>
            )}
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 60, rotateX: 18 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 1.1, delay: 0.5, ease }}
          style={reduce ? { transformPerspective: 1200 } : { y: dashY, transformPerspective: 1200 }}
          className="will-change-transform relative mx-auto mt-20 max-w-4xl text-left"
        >
          {chips.map((p, i) => (
            <FloatingChip
              key={p.slug}
              icon={(p.icon && ICONS[p.icon]) || Sparkles}
              label={p.name}
              className={CHIP_POSITIONS[i] ?? ''}
              delay={1.3 + i * 0.15}
            />
          ))}
          <TiltCard max={6}>
            <div className="relative">
              <div
                aria-hidden="true"
                className="absolute -inset-px rounded-2xl bg-linear-to-b from-teal-400/50 via-teal-400/10 to-transparent"
              />
              <div aria-hidden="true" className="absolute -inset-10 -z-10 rounded-[3rem] glow text-teal-500/10" />
              <div className="relative">
                <DashboardMockup dark />
              </div>
            </div>
          </TiltCard>
        </motion.div>
      </section>

      {tickerItems.length > 0 && (
        <div className="relative border-y border-white/10 bg-white/[0.02] py-5">
          <Marquee>
            {tickerItems.map((t) => (
              <span
                key={t}
                className="flex items-center gap-6 px-6 text-sm font-medium tracking-wide whitespace-nowrap text-white/60 uppercase"
              >
                {t}
                <span aria-hidden="true" className="size-1.5 rotate-45 bg-teal-500" />
              </span>
            ))}
          </Marquee>
        </div>
      )}
    </div>
  )
}
