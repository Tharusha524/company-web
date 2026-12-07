import { motion, useScroll, useSpring } from 'motion/react'
import { useRef } from 'react'
import { Link } from 'react-router'
import { Aurora } from '@/components/brand/Aurora'
import { IndustryCard, ProductCard } from '@/components/cards/ContentCards'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { GlowCard } from '@/components/motion/GlowCard'
import { Reveal } from '@/components/motion/Reveal'
import { Spotlight } from '@/components/motion/Spotlight'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import type { IndustrySummary, ProductSummary, ServiceSummary } from '@/types/content'

/** Product grid with real screenshots: featured product large, the rest in a balanced grid. */
export function ProductBento({
  eyebrow,
  title,
  products,
}: {
  eyebrow?: string
  title: string
  products: ProductSummary[]
}) {
  const featured = products.find((p) => p.is_featured) ?? products[0]
  if (!featured) return null
  const others = products.filter((p) => p !== featured)

  return (
    <section id="products" className="relative overflow-hidden py-28">
      <Aurora />
      <div className="relative mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow={eyebrow} title={title} center />
        <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <Reveal className="md:col-span-2 lg:row-span-2">
            <ProductCard product={featured} large />
          </Reveal>
          {others.map((p, i) => (
            <Reveal key={p.slug} delay={(i % 3) * 0.08}>
              <ProductCard product={p} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

export function IndustriesGrid({
  eyebrow,
  title,
  industries,
  productsByIndustry,
}: {
  eyebrow?: string
  title: string
  industries: IndustrySummary[]
  productsByIndustry?: Record<string, string[]>
}) {
  if (industries.length === 0) return null
  return (
    <section className="relative overflow-hidden bg-linear-to-b from-navy-950 via-[#0c1d30] to-navy-950 py-28">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-white/10 to-transparent"
      />
      <div className="relative mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow={eyebrow} title={title} />
        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {industries.map((ind, i) => (
            <Reveal key={ind.slug} delay={i * 0.08}>
              <IndustryCard industry={ind} products={productsByIndustry?.[ind.slug]} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Services shown as the step-by-step way DIO works; the line draws on scroll. */
export function ProcessTimeline({
  eyebrow,
  title,
  services,
}: {
  eyebrow?: string
  title: string
  services: ServiceSummary[]
}) {
  const ref = useRef<HTMLOListElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 55%'] })
  const lineScale = useSpring(scrollYProgress, { stiffness: 90, damping: 25 })

  if (services.length === 0) return null

  return (
    <section className="relative overflow-hidden py-28 text-white">
      <Aurora variant="navy" />
      <Spotlight color="rgba(40,162,162,0.10)" />
      <div className="relative mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow={eyebrow} title={title} />
        <ol
          ref={ref}
          className={`relative mt-16 grid gap-6 ${services.length >= 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'}`}
        >
          <div aria-hidden="true" className="absolute top-12 right-0 left-0 hidden h-px bg-white/10 lg:block" />
          <motion.div
            aria-hidden="true"
            style={{ scaleX: lineScale }}
            className="will-change-transform absolute top-12 right-0 left-0 hidden h-px origin-left bg-linear-to-r from-teal-400 to-teal-600 shadow-[0_0_14px_rgba(79,192,191,0.9)] lg:block"
          />
          {services.map((s, i) => (
            <Reveal key={s.slug} delay={i * 0.12}>
              <li className="group relative h-full">
                <GlowCard className="h-full p-6 transition duration-500 group-hover:-translate-y-1">
                  <span className="relative grid size-12 place-items-center rounded-full border border-teal-400/50 bg-navy-950 font-display text-sm font-bold text-teal-300 transition-all duration-300 group-hover:scale-110 group-hover:bg-teal-500 group-hover:text-white group-hover:shadow-[0_0_28px_rgba(79,192,191,0.7)]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-6 font-display text-lg font-bold">
                    <Link to={`/services/${s.slug}`} className="transition hover:text-teal-300">
                      <span className="absolute inset-0" aria-hidden="true" />
                      {s.title}
                    </Link>
                  </h3>
                  {s.summary && <p className="mt-2 text-sm leading-relaxed text-white/60">{s.summary}</p>}
                </GlowCard>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  )
}

export interface Reason {
  icon?: string
  title: string
  text?: string
}

export function ReasonsGrid({ eyebrow, title, items }: { eyebrow?: string; title: string; items: Reason[] }) {
  if (items.length === 0) return null
  return (
    <section className="relative overflow-hidden py-28">
      <Aurora />
      <div className="relative mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow={eyebrow} title={title} center />
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((r, i) => (
            <Reveal key={r.title} delay={i * 0.08}>
              <GlowCard className="group h-full p-7">
                <span className="grid size-12 place-items-center rounded-xl bg-linear-to-br from-teal-400/25 to-teal-700/20 text-teal-300 ring-1 ring-teal-400/25 transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6">
                  <DynamicIcon icon={r.icon} className="size-6" />
                </span>
                <h3 className="mt-5 font-display font-bold text-white">{r.title}</h3>
                {r.text && <p className="mt-2 text-sm leading-relaxed text-white/60">{r.text}</p>}
              </GlowCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
