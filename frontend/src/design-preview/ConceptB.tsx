import { ArrowRight, ArrowUpRight, Building2, Dumbbell, ShoppingCart, Sparkles, Wallet, type LucideIcon } from 'lucide-react'
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react'
import { useRef, useState } from 'react'
import { GlowCard } from '@/components/motion/GlowCard'
import { Magnetic } from '@/components/motion/Magnetic'
import { Marquee } from '@/components/motion/Marquee'
import { ScrollProgress } from '@/components/motion/ScrollProgress'
import { SplitWords } from '@/components/motion/SplitWords'
import { Spotlight } from '@/components/motion/Spotlight'
import { TiltCard } from '@/components/motion/TiltCard'
import { DashboardMockup } from '@/components/brand/DashboardMockup'
import { MobileMenu } from './MobileMenu'
import { OrbitArcs } from '@/components/brand/OrbitArcs'
import { PreviewBanner } from './PreviewBanner'
import { Reveal } from '@/components/motion/Reveal'
import { SiteFooter } from './SiteFooter'
import { company, industries, navItems, process, products, reasons } from './content'

const ease = [0.22, 1, 0.36, 1] as const

/* ------------------------------------------------------------------ */
/* Header: transparent over the hero, frosted glass once scrolled      */
/* ------------------------------------------------------------------ */
function Header() {
  const { scrollY } = useScroll()
  const [scrolled, setScrolled] = useState(false)
  const [hovered, setHovered] = useState<number | null>(null)
  useMotionValueEvent(scrollY, 'change', (y) => setScrolled(y > 24))

  return (
    <header
      className={`sticky top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-500 ${
        scrolled ? 'border-b border-white/10 bg-navy-950/75 backdrop-blur-xl' : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className={`relative mx-auto flex max-w-(--container-content) items-center justify-between px-6 h-20`}>
        <a href="#" className="group flex items-center gap-3 text-white" aria-label="DIO Solutions home">
          <span className="grid h-11 place-items-center rounded-xl bg-white px-2.5 shadow-lg shadow-teal-500/20 transition-transform duration-300 group-hover:rotate-[-4deg] group-hover:scale-105">
            <img src="/brand/dio-logo.webp" alt="" width={44} height={30} className="h-7 w-auto" />
          </span>
          <span className="font-display text-lg font-bold">DIO Solutions</span>
        </a>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1 text-sm font-medium text-white/75 backdrop-blur" onPointerLeave={() => setHovered(null)}>
            {navItems.map((item, i) => (
              <li key={item} className="relative" onPointerEnter={() => setHovered(i)}>
                {hovered === i && (
                  <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-white/10" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />
                )}
                <a href="#" className="relative block rounded-full px-4 py-2 transition-colors hover:text-white">
                  {item}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden lg:block">
          <Magnetic strength={0.2}>
            <a href="#contact" className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-500">
              <span className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              <span className="relative">Book a demo</span>
            </a>
          </Magnetic>
        </div>
        <MobileMenu dark />
      </div>
    </header>
  )
}

/* ------------------------------------------------------------------ */
/* Floating product chips around the dashboard                          */
/* ------------------------------------------------------------------ */
function FloatingChip({ icon: Icon, label, className, delay }: { icon: LucideIcon; label: string; className: string; delay: number }) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0, scale: 0.8, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.7, delay, ease }}
      className={`absolute z-10 hidden lg:block ${className}`}
    >
      <div className="flex animate-float items-center gap-2.5 rounded-xl border border-white/10 bg-navy-900/80 px-3.5 py-2.5 text-sm font-medium text-white shadow-xl shadow-navy-950/50 backdrop-blur-md motion-reduce:animate-none" style={{ animationDelay: `${delay}s` }}>
        <span className="grid size-7 place-items-center rounded-lg bg-teal-500/20 text-teal-400">
          <Icon className="size-4" />
        </span>
        {label}
      </div>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* Hero                                                                 */
/* ------------------------------------------------------------------ */
function Hero() {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const orbitY = useTransform(scrollYProgress, [0, 1], [0, 220])
  const orbitRotate = useTransform(scrollYProgress, [0, 1], [0, 25])
  const glowY = useTransform(scrollYProgress, [0, 1], [0, 120])
  const textY = useTransform(scrollYProgress, [0, 0.6], [0, 80])
  const textOpacity = useTransform(scrollYProgress, [0, 0.55], [1, 0])
  const dashY = useSpring(useTransform(scrollYProgress, [0, 1], [0, -90]), { stiffness: 80, damping: 20 })

  return (
    <div ref={ref} className="relative -mt-20 overflow-hidden bg-navy-950 pt-20 text-white">
      {/* layered background */}
      <motion.div style={reduce ? undefined : { y: glowY }} className="pointer-events-none absolute top-[-25%] left-1/2 h-[46rem] w-[46rem] -translate-x-1/2 rounded-full bg-teal-600/25 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-[30rem] w-[30rem] rounded-full bg-navy-600/30 blur-[120px]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-size-[64px_64px] mask-[radial-gradient(ellipse_at_50%_30%,black_20%,transparent_70%)]" />
      <Spotlight />

      <section className="relative mx-auto max-w-(--container-content) px-6 pt-16 pb-28 text-center lg:pt-24">
        <motion.div style={reduce ? undefined : { y: orbitY, rotate: orbitRotate }} className="pointer-events-none absolute top-0 left-1/2 w-[56rem] max-w-none -translate-x-1/2">
          <OrbitArcs tone="dark" className="w-full opacity-90" />
        </motion.div>

        <motion.div style={reduce ? undefined : { y: textY, opacity: textOpacity }} className="relative">
          <motion.p
            initial={{ opacity: 0, y: 12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.6, ease }}
            className="inline-flex items-center gap-2 rounded-full border border-teal-400/30 bg-teal-400/10 px-4 py-1.5 text-sm font-medium text-teal-300 shadow-[0_0_30px_rgba(40,162,162,0.25)]"
          >
            <Sparkles className="size-4" /> ERP · POS · Payroll · KPIs
          </motion.p>

          <h1 className="mx-auto mt-8 max-w-4xl font-display text-[2.6rem] leading-[1.04] font-extrabold tracking-tight sm:text-6xl lg:text-[5.25rem]">
            <SplitWords
              delay={0.15}
              parts={[
                { text: 'Digitalize your' },
                { text: 'industry operations', className: 'animate-shimmer bg-linear-to-r from-teal-300 via-teal-500 to-teal-200 bg-size-[200%_auto] bg-clip-text text-transparent' },
              ]}
            />
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.55, ease }}
            className="mx-auto mt-7 max-w-2xl text-lg leading-relaxed text-white/70"
          >
            Connected software for supermarkets, retail, gyms and growing companies — so every sale, shift and number is in one place.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.7, ease }}
            className="mt-10 flex flex-wrap justify-center gap-3"
          >
            <Magnetic>
              <a href="#products" className="group inline-flex items-center gap-2 rounded-full bg-white px-7 py-4 font-semibold text-navy-900 shadow-[0_8px_40px_rgba(255,255,255,0.15)] transition hover:bg-teal-100">
                Explore products <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
              </a>
            </Magnetic>
            <a href="#contact" className="inline-flex items-center gap-2 rounded-full border border-white/20 px-7 py-4 font-semibold transition hover:border-white/40 hover:bg-white/10">
              Talk to our team
            </a>
          </motion.div>
        </motion.div>

        {/* dashboard with floating chips */}
        <motion.div
          initial={{ opacity: 0, y: 60, rotateX: 18 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 1.1, delay: 0.5, ease }}
          style={reduce ? { transformPerspective: 1200 } : { y: dashY, transformPerspective: 1200 }}
          className="relative mx-auto mt-20 max-w-3xl text-left"
        >
          <FloatingChip icon={ShoppingCart} label="Supermarket POS" className="-top-6 -left-24" delay={1.3} />
          <FloatingChip icon={Building2} label="ERP System" className="-top-10 -right-20" delay={1.45} />
          <FloatingChip icon={Wallet} label="Payroll" className="-right-28 bottom-24" delay={1.6} />
          <FloatingChip icon={Dumbbell} label="Gym Management" className="bottom-32 -left-44" delay={1.75} />

          <TiltCard max={6}>
            <div className="relative">
              <div className="absolute -inset-px rounded-2xl bg-linear-to-b from-teal-400/50 via-teal-400/10 to-transparent" />
              <div className="absolute -inset-10 -z-10 rounded-[3rem] bg-teal-500/10 blur-3xl" />
              <div className="relative">
                <DashboardMockup dark />
              </div>
            </div>
          </TiltCard>
        </motion.div>
      </section>

      {/* capability ticker */}
      <div className="relative border-y border-white/10 bg-white/[0.02] py-5">
        <Marquee>
          {['Supermarkets', 'Checkout & billing', 'Retail shops', 'Mobile app', 'Gyms & fitness', 'Memberships', 'Payroll', 'Daily KPIs', 'ERP', 'Training & support'].map((t) => (
            <span key={t} className="flex items-center gap-6 px-6 text-sm font-medium tracking-wide whitespace-nowrap text-white/60 uppercase">
              {t}
              <span className="size-1.5 rotate-45 bg-teal-500" />
            </span>
          ))}
        </Marquee>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Sparkline for the featured BizOS card                                */
/* ------------------------------------------------------------------ */
function Sparkline() {
  return (
    <svg viewBox="0 0 300 90" className="h-24 w-full" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="spark-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#4FC0BF" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#4FC0BF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path
        d="M0 70 C30 62 45 66 70 52 S110 58 135 40 S180 46 205 28 S255 30 300 8 L300 90 L0 90 Z"
        fill="url(#spark-fill)"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1, delay: 0.8 }}
      />
      <motion.path
        d="M0 70 C30 62 45 66 70 52 S110 58 135 40 S180 46 205 28 S255 30 300 8"
        stroke="#4FC0BF"
        strokeWidth="3"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.6, ease }}
      />
    </svg>
  )
}

function SectionIntro({ eyebrow, title, dark = false, center = false }: { eyebrow: string; title: string; dark?: boolean; center?: boolean }) {
  return (
    <Reveal className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      <p className={`inline-flex items-center gap-3 text-sm font-semibold tracking-widest uppercase ${dark ? 'text-teal-400' : 'text-teal-600'}`}>
        <motion.span
          className="h-px bg-current"
          initial={{ width: 0 }}
          whileInView={{ width: 32 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.2, ease }}
        />
        {eyebrow}
      </p>
      <h2 className={`mt-4 font-display text-3xl font-bold tracking-tight sm:text-[2.75rem] sm:leading-[1.1] ${dark ? 'text-white' : 'text-navy-800'}`}>{title}</h2>
    </Reveal>
  )
}

/* ------------------------------------------------------------------ */
/* Process with a line that draws as you scroll                         */
/* ------------------------------------------------------------------ */
function Process() {
  const ref = useRef<HTMLOListElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 55%'] })
  const lineScale = useSpring(scrollYProgress, { stiffness: 90, damping: 25 })

  return (
    <section className="relative overflow-hidden bg-navy-950 py-28 text-white">
      <div className="pointer-events-none absolute top-0 right-0 h-96 w-96 rounded-full bg-teal-600/10 blur-[120px]" />
      <Spotlight color="rgba(40,162,162,0.10)" />
      <div className="relative mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow="How we work" title="A clear path from first visit to go‑live" dark />
        <ol ref={ref} className="relative mt-16 grid gap-12 md:grid-cols-4 md:gap-6">
          <div className="absolute top-5 right-0 left-0 hidden h-px bg-white/10 md:block" />
          <motion.div style={{ scaleX: lineScale }} className="absolute top-5 right-0 left-0 hidden h-px origin-left bg-linear-to-r from-teal-400 to-teal-600 shadow-[0_0_12px_rgba(79,192,191,0.8)] md:block" />
          {process.map((step, i) => (
            <Reveal key={step.title} delay={i * 0.12}>
              <li className="group relative">
                <span className="relative grid size-10 place-items-center rounded-full border border-teal-400/60 bg-navy-950 text-sm font-bold text-teal-300 transition-all duration-300 group-hover:scale-110 group-hover:bg-teal-500 group-hover:text-white group-hover:shadow-[0_0_24px_rgba(79,192,191,0.6)]">
                  {i + 1}
                </span>
                <h3 className="mt-6 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/65">{step.text}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                 */
/* ------------------------------------------------------------------ */

/** CONCEPT B — "Orbit": dark, futuristic, built around the logo's orbit motif. */
export function ConceptB() {
  const featured = products.find((p) => p.slug === 'bizos')!
  const others = products.filter((p) => p.slug !== 'bizos')

  return (
    <div className="bg-white">
      <ScrollProgress />
      <PreviewBanner label="B — Orbit" />
      <Header />
      <Hero />

      <main>
        {/* Products — bento */}
        <section id="products" className="relative bg-surface py-28">
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow="Product suite" title="Six systems. One connected business." center />
            <div className="mt-16 grid gap-5 lg:grid-cols-3">
              <Reveal className="lg:row-span-3">
                <a href="#" className="group block h-full">
                  <GlowCard glow="rgba(79,192,191,0.55)" className="flex h-full flex-col rounded-3xl bg-navy-800 p-8 text-white transition-transform duration-500 group-hover:-translate-y-1.5">
                    <OrbitArcs tone="dark" className="pointer-events-none absolute -right-40 -bottom-40 w-[30rem] max-w-none opacity-70" />
                    <span className="relative grid size-12 place-items-center rounded-xl bg-teal-600 shadow-lg shadow-teal-500/30 transition-transform duration-500 group-hover:scale-110 group-hover:rotate-[-6deg]">
                      <featured.icon className="size-6" />
                    </span>
                    <p className="relative mt-6 text-xs font-semibold tracking-widest text-teal-400 uppercase">Featured</p>
                    <h3 className="relative mt-2 font-display text-3xl font-bold">{featured.name}</h3>
                    <p className="relative mt-3 text-white/75">{featured.summary}</p>
                    <div className="relative mt-8 flex-1 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                      <p className="text-xs text-white/55">Daily KPI trend · sample</p>
                      <Sparkline />
                    </div>
                    <span className="relative mt-8 inline-flex items-center gap-1.5 font-semibold text-teal-400">
                      Discover BizOS <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1" />
                    </span>
                  </GlowCard>
                </a>
              </Reveal>
              {others.map((p, i) => (
                <Reveal key={p.slug} delay={(i % 2) * 0.1} className={i === others.length - 1 ? 'lg:col-span-2' : undefined}>
                  <a href="#" className="group block h-full">
                    <GlowCard className="flex h-full gap-5 rounded-3xl border border-line bg-white p-6 shadow-card transition duration-500 group-hover:-translate-y-1.5 group-hover:shadow-lift">
                      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-teal-100 text-teal-700 transition-all duration-500 group-hover:scale-110 group-hover:rotate-[-6deg] group-hover:bg-teal-600 group-hover:text-white group-hover:shadow-lg group-hover:shadow-teal-500/30">
                        <p.icon className="size-5" />
                      </span>
                      <span className="flex-1">
                        <span className="flex items-center justify-between gap-2 font-semibold text-navy-800">
                          {p.name}
                          <ArrowUpRight className="size-4 shrink-0 text-muted opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-teal-600 group-hover:opacity-100" />
                        </span>
                        <span className="mt-1.5 block text-sm leading-relaxed text-muted">{p.summary}</span>
                      </span>
                    </GlowCard>
                  </a>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Industries */}
        <section className="py-28">
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow="Industries" title="Made for counters, floors and offices" />
            <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {industries.map((ind, i) => (
                <Reveal key={ind.name} delay={i * 0.08}>
                  <GlowCard className="group h-full rounded-3xl border border-line bg-white p-7 transition duration-500 hover:-translate-y-1.5 hover:shadow-lift">
                    <span className="grid size-14 place-items-center rounded-2xl bg-navy-800 text-white transition-all duration-500 group-hover:bg-teal-600 group-hover:shadow-lg group-hover:shadow-teal-500/30">
                      <ind.icon className="size-6 transition-transform duration-500 group-hover:scale-110" />
                    </span>
                    <h3 className="mt-6 text-lg font-semibold text-navy-800">{ind.name}</h3>
                    <p className="mt-2 text-sm text-muted">{ind.text}</p>
                    <ul className="mt-5 flex flex-wrap gap-1.5">
                      {ind.products.map((name) => (
                        <li key={name} className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-navy-800 ring-1 ring-line transition-colors group-hover:bg-teal-100 group-hover:ring-teal-600/20">
                          {name}
                        </li>
                      ))}
                    </ul>
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <Process />

        {/* Why DIO */}
        <section className="py-28">
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow="Why DIO" title="Technology that fits your business" center />
            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {reasons.map((r, i) => (
                <Reveal key={r.title} delay={i * 0.08}>
                  <GlowCard className="group h-full rounded-3xl bg-surface p-7 ring-1 ring-line">
                    <r.icon className="size-7 text-teal-600 transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6" />
                    <h3 className="mt-5 font-semibold text-navy-800">{r.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{r.text}</p>
                  </GlowCard>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section id="contact" className="px-6 pb-28">
          <Reveal className="mx-auto max-w-(--container-content)">
            <div className="relative overflow-hidden rounded-[2rem] bg-navy-950 p-px">
              {/* rotating gradient border */}
              <motion.div
                aria-hidden="true"
                className="absolute top-1/2 left-1/2 aspect-square w-[150%] -translate-x-1/2 -translate-y-1/2 bg-[conic-gradient(from_0deg,transparent_0deg,#28A2A2_60deg,transparent_120deg,transparent_360deg)]"
                animate={{ rotate: 360 }}
                transition={{ duration: 8, repeat: Infinity, ease: 'linear' }}
              />
              <div className="relative overflow-hidden rounded-[calc(2rem-1px)] bg-navy-950 px-8 py-16 text-white sm:px-16 sm:py-20">
                <Spotlight color="rgba(40,162,162,0.20)" size={500} />
                <OrbitArcs tone="dark" className="pointer-events-none absolute -top-64 -right-40 w-[40rem] max-w-none" />
                <div className="relative flex flex-col items-start justify-between gap-10 md:flex-row md:items-center">
                  <div className="max-w-xl">
                    <h2 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">Let’s talk about your business</h2>
                    <p className="mt-4 text-lg text-white/70">
                      Our team will visit you, understand your needs and recommend the right system. Call{' '}
                      <a href={company.phoneHref} className="font-semibold text-teal-400 underline-offset-4 hover:underline">
                        {company.phone}
                      </a>
                      .
                    </p>
                  </div>
                  <Magnetic>
                    <a href="#" className="group relative inline-flex shrink-0 items-center gap-2 overflow-hidden rounded-full bg-teal-600 px-8 py-4.5 text-lg font-semibold shadow-[0_10px_40px_rgba(40,162,162,0.45)] transition hover:bg-teal-500">
                      <span className="absolute inset-0 -translate-x-full bg-linear-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
                      <span className="relative">Book a free demo</span>
                      <ArrowRight className="relative size-5 transition-transform duration-300 group-hover:translate-x-1" />
                    </a>
                  </Magnetic>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
