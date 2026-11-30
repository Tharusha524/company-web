import { ArrowRight } from 'lucide-react'
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { Aurora } from '@/components/brand/Aurora'
import { OrbitArcs } from '@/components/brand/OrbitArcs'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import type { ServiceSummary } from '@/types/content'
import { ProcessTimeline } from './HomeSections'
import { useText } from '@/lib/siteTexts'

const ease = [0.22, 1, 0.36, 1] as const

/**
 * Scroll-driven story of how DIO works: the section pins while you scroll and each step
 * takes the stage in turn, with a progress rail on the left. Large screens only; phones,
 * tablets and reduced motion get the normal timeline.
 */
export function ProcessStory({
  eyebrow,
  title,
  services,
}: {
  eyebrow?: string
  title: string
  services: ServiceSummary[]
}) {
  const large = useMediaQuery('(min-width: 1024px)')
  const reduce = useReducedMotion()

  if (services.length < 2 || !large || reduce)
    return <ProcessTimeline eyebrow={eyebrow} title={title} services={services} />
  return <PinnedStory eyebrow={eyebrow} title={title} services={services} />
}

function PinnedStory({ eyebrow, title, services }: { eyebrow?: string; title: string; services: ServiceSummary[] }) {
  const t = useText()
  const ref = useRef<HTMLElement>(null)
  const n = services.length
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })
  const orbit = useTransform(scrollYProgress, [0, 1], [0, 140])
  const [active, setActive] = useState(0)

  useMotionValueEvent(scrollYProgress, 'change', (v) => {
    setActive(Math.min(n - 1, Math.max(0, Math.floor(v * n))))
  })

  /** Scroll so that step i is on stage. */
  const goTo = (i: number) => {
    const el = ref.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    const run = el.offsetHeight - window.innerHeight
    window.scrollTo({ top: top + run * ((i + 0.5) / n), behavior: 'smooth' })
  }

  const step = services[active]!

  return (
    <section ref={ref} className="relative overflow-x-clip text-white" style={{ height: `${n * 75 + 60}vh` }}>
      <div className="sticky top-0 flex h-dvh flex-col justify-center overflow-hidden pt-20">
        <Aurora variant="navy" />
        <div className="relative mx-auto w-full max-w-(--container-content) px-6">
          <SectionIntro eyebrow={eyebrow} title={title} />

          <div className="mt-12 grid grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] items-center gap-16">
            {/* Progress rail with the steps */}
            <ol className="relative space-y-2 pl-8" aria-label="Steps">
              <span aria-hidden="true" className="absolute top-3 bottom-3 left-[0.6rem] w-px bg-white/10" />
              <motion.span
                aria-hidden="true"
                style={{ scaleY: progress }}
                className="absolute top-3 bottom-3 left-[0.6rem] w-px origin-top bg-linear-to-b from-teal-300 to-teal-600 shadow-[0_0_14px_rgba(79,192,191,0.9)]"
              />
              {services.map((s, i) => {
                const on = i === active
                const done = i < active
                return (
                  <li key={s.slug} className="relative">
                    <span
                      aria-hidden="true"
                      className={`absolute top-1/2 -left-8 size-[1.2rem] -translate-y-1/2 rounded-full border-2 transition-all duration-500 ${on ? 'scale-110 border-teal-300 bg-teal-500 shadow-[0_0_20px_rgba(79,192,191,0.9)]' : done ? 'border-teal-500 bg-teal-700' : 'border-white/25 bg-navy-950'}`}
                    />
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-current={on ? 'step' : undefined}
                      className={`w-full rounded-xl px-4 py-3 text-left transition-all duration-500 ${on ? 'bg-white/[0.06] text-white' : 'text-white/45 hover:text-white/80'}`}
                    >
                      <span className="block text-xs font-semibold tracking-widest text-teal-400/80 uppercase">
                        Step {String(i + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={`mt-1 block font-display font-bold transition-all duration-500 ${on ? 'text-2xl' : 'text-lg'}`}
                      >
                        {s.title}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ol>

            {/* Stage */}
            <div className="relative h-[min(26rem,52vh)]">
              <motion.div
                aria-hidden="true"
                style={{ rotate: orbit }}
                className="pointer-events-none absolute top-1/2 left-1/2 w-[40rem] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-60"
              >
                <OrbitArcs tone="dark" className="w-full" />
              </motion.div>
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.article
                  key={step.slug}
                  initial={{ opacity: 0, y: 70, rotateX: -18, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -70, rotateX: 18, filter: 'blur(8px)' }}
                  transition={{ duration: 0.65, ease }}
                  style={{ transformPerspective: 1200 }}
                  className="glass absolute inset-0 flex flex-col justify-center overflow-hidden rounded-[2rem] p-12"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-10 -right-4 font-display text-[13rem] leading-none font-extrabold text-white/[0.04] select-none"
                  >
                    {String(active + 1).padStart(2, '0')}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-24 -left-24 size-72 rounded-full bg-teal-500/20 blur-3xl"
                  />
                  <span className="relative grid size-16 place-items-center rounded-2xl bg-linear-to-br from-teal-400 to-teal-700 text-white shadow-[0_20px_50px_-10px_rgba(40,162,162,0.8)] ring-1 ring-white/20">
                    <DynamicIcon icon={step.icon} className="size-8" />
                  </span>
                  <h3 className="relative mt-8 font-display text-4xl font-bold">{step.title}</h3>
                  {step.summary && (
                    <p className="relative mt-4 max-w-lg text-lg leading-relaxed text-white/70">{step.summary}</p>
                  )}
                  <Link
                    to={`/services/${step.slug}`}
                    className="group relative mt-8 inline-flex w-fit items-center gap-2 font-semibold text-teal-300 transition hover:text-teal-200"
                  >
                    Learn more{' '}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
                  </Link>
                </motion.article>
              </AnimatePresence>
            </div>
          </div>

          <p className="mt-10 text-center text-xs tracking-widest text-white/35 uppercase" aria-hidden="true">
            {t('home.process.hint')} · {String(active + 1).padStart(2, '0')} / {String(n).padStart(2, '0')}
          </p>
        </div>
      </div>
    </section>
  )
}
