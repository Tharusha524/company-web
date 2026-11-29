import { ArrowRight, ArrowUpRight, Check } from 'lucide-react'
import { motion } from 'motion/react'
import { DashboardMockup } from '@/components/brand/DashboardMockup'
import { MobileMenu } from './MobileMenu'
import { OrbitArcs } from '@/components/brand/OrbitArcs'
import { PreviewBanner } from './PreviewBanner'
import { Reveal } from '@/components/motion/Reveal'
import { SiteFooter } from './SiteFooter'
import { company, industries, navItems, process, products, reasons } from './content'

/** CONCEPT A — "Clarity": light, international corporate, product-led. */
export function ConceptA() {
  return (
    <div className="bg-white">
      <PreviewBanner label="A — Clarity" />

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-line/70 bg-white/85 backdrop-blur-md">
        <div className="relative mx-auto flex h-18 max-w-(--container-content) items-center justify-between px-6">
          <a href="#" className="flex items-center gap-3" aria-label="DIO Solutions home">
            <img src="/brand/dio-logo.webp" alt="" width={66} height={45} className="h-10 w-auto" />
            <span className="font-display text-lg font-bold text-navy-800">DIO Solutions</span>
          </a>
          <nav aria-label="Primary" className="hidden lg:block">
            <ul className="flex gap-8 text-[15px] font-medium text-navy-800/80">
              {navItems.map((item) => (
                <li key={item}>
                  <a href="#" className="relative py-2 transition-colors hover:text-navy-800 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:bg-teal-600 after:transition-transform hover:after:scale-x-100">
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <a href="#contact" className="hidden rounded-md bg-navy-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-700 lg:inline-flex">
            Book a demo
          </a>
          <MobileMenu />
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden">
          <OrbitArcs className="pointer-events-none absolute -top-40 -right-40 w-[46rem] max-w-none opacity-80" />
          <div className="relative mx-auto grid max-w-(--container-content) items-center gap-14 px-6 pt-16 pb-20 lg:grid-cols-2 lg:pt-24 lg:pb-28">
            <div>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="inline-flex items-center gap-2 rounded-full border border-teal-600/30 bg-teal-100/60 px-3 py-1 text-sm font-medium text-teal-700"
              >
                <span className="size-1.5 rounded-full bg-teal-600" /> Business software by DIO Solutions
              </motion.p>
              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.08 }}
                className="mt-6 font-display text-4xl leading-[1.08] font-extrabold tracking-tight text-navy-800 sm:text-5xl lg:text-6xl"
              >
                Digitalize your <span className="text-teal-600">industry operations</span>
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.16 }}
                className="mt-6 max-w-xl text-lg leading-relaxed text-muted"
              >
                ERP, POS, payroll and daily KPI software that helps your team run sales, stock, staff and performance from
                connected systems.
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.24 }}
                className="mt-9 flex flex-wrap gap-3"
              >
                <a href="#products" className="group inline-flex items-center gap-2 rounded-md bg-navy-800 px-6 py-3.5 font-semibold text-white shadow-card transition hover:bg-navy-700">
                  Explore products <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                </a>
                <a href="#contact" className="inline-flex items-center gap-2 rounded-md border border-line bg-white px-6 py-3.5 font-semibold text-navy-800 transition hover:border-navy-800/30">
                  Talk to our team
                </a>
              </motion.div>
              <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
                {['Configured to your workflow', 'Training included', 'Local support'].map((t) => (
                  <li key={t} className="flex items-center gap-2"><Check className="size-4 text-teal-600" /> {t}</li>
                ))}
              </ul>
            </div>
            <motion.div
              initial={{ opacity: 0, y: 30, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="relative mx-auto w-full max-w-lg"
            >
              <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-linear-to-br from-teal-100 to-navy-800/5" />
              <DashboardMockup />
            </motion.div>
          </div>
        </section>

        {/* Products */}
        <section id="products" className="bg-surface py-24">
          <div className="mx-auto max-w-(--container-content) px-6">
            <Reveal className="max-w-2xl">
              <p className="text-sm font-semibold tracking-widest text-teal-600 uppercase">Our products</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-navy-800 sm:text-4xl">
                One family of software for everyday business
              </h2>
              <p className="mt-4 text-lg text-muted">Choose the system you need today and connect more as you grow.</p>
            </Reveal>
            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p, i) => (
                <Reveal key={p.slug} delay={(i % 3) * 0.08}>
                  <a href="#" className="group flex h-full flex-col rounded-xl border border-line bg-white p-7 shadow-card transition duration-300 hover:-translate-y-1 hover:border-teal-600/40 hover:shadow-lift">
                    <span className="grid size-12 place-items-center rounded-lg bg-navy-800 text-white transition-colors group-hover:bg-teal-600">
                      <p.icon className="size-6" />
                    </span>
                    <h3 className="mt-6 text-lg font-semibold text-navy-800">{p.name}</h3>
                    <p className="mt-2 flex-1 text-[15px] leading-relaxed text-muted">{p.summary}</p>
                    <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700">
                      Learn more <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </span>
                  </a>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Industries */}
        <section className="py-24">
          <div className="mx-auto max-w-(--container-content) px-6">
            <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div className="max-w-xl">
                <p className="text-sm font-semibold tracking-widest text-teal-600 uppercase">Industries</p>
                <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-navy-800 sm:text-4xl">Built for the way you work</h2>
              </div>
              <a href="#" className="inline-flex items-center gap-2 font-semibold text-navy-800 hover:text-teal-700">
                All industries <ArrowRight className="size-4" />
              </a>
            </Reveal>
            <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {industries.map((ind, i) => (
                <Reveal key={ind.name} delay={i * 0.06}>
                  <div className="h-full rounded-xl border border-line p-6">
                    <ind.icon className="size-7 text-teal-600" />
                    <h3 className="mt-5 font-semibold text-navy-800">{ind.name}</h3>
                    <p className="mt-2 text-sm text-muted">{ind.text}</p>
                    <ul className="mt-4 flex flex-wrap gap-1.5">
                      {ind.products.map((name) => (
                        <li key={name} className="rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-navy-800">{name}</li>
                      ))}
                    </ul>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Why DIO — dark feature section */}
        <section className="relative overflow-hidden bg-navy-800 py-24 text-white">
          <OrbitArcs tone="dark" className="pointer-events-none absolute -bottom-72 -left-60 w-[44rem] max-w-none" />
          <div className="relative mx-auto grid max-w-(--container-content) gap-14 px-6 lg:grid-cols-[1fr_1.4fr]">
            <Reveal>
              <p className="text-sm font-semibold tracking-widest text-teal-400 uppercase">Why DIO</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">Technology that fits your business, not the other way round</h2>
            </Reveal>
            <div className="grid gap-5 sm:grid-cols-2">
              {reasons.map((r, i) => (
                <Reveal key={r.title} delay={i * 0.06}>
                  <div className="h-full rounded-xl border border-white/10 bg-white/5 p-6">
                    <r.icon className="size-6 text-teal-400" />
                    <h3 className="mt-4 font-semibold">{r.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-white/70">{r.text}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Process */}
        <section className="py-24">
          <div className="mx-auto max-w-(--container-content) px-6">
            <Reveal className="mx-auto max-w-2xl text-center">
              <p className="text-sm font-semibold tracking-widest text-teal-600 uppercase">How we work</p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-navy-800 sm:text-4xl">From first call to go-live</h2>
            </Reveal>
            <ol className="mt-14 grid gap-8 md:grid-cols-4">
              {process.map((step, i) => (
                <Reveal key={step.title} delay={i * 0.08}>
                  <li className="relative">
                    <span className="font-display text-5xl font-extrabold text-teal-600/20">0{i + 1}</span>
                    <h3 className="mt-2 text-lg font-semibold text-navy-800">{step.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{step.text}</p>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* CTA */}
        <section id="contact" className="px-6 pb-24">
          <Reveal className="relative mx-auto max-w-(--container-content) overflow-hidden rounded-2xl bg-linear-to-br from-navy-800 to-navy-950 px-8 py-16 text-center text-white sm:px-16">
            <OrbitArcs tone="dark" className="pointer-events-none absolute -top-48 -right-48 w-[36rem] max-w-none" />
            <h2 className="relative font-display text-3xl font-bold tracking-tight sm:text-4xl">Ready to digitalize your operations?</h2>
            <p className="relative mx-auto mt-4 max-w-xl text-white/75">Tell us about your business and we will recommend the right system for you.</p>
            <div className="relative mt-8 flex flex-wrap justify-center gap-3">
              <a href="#" className="rounded-md bg-teal-600 px-6 py-3.5 font-semibold text-white transition hover:bg-teal-500">Book a free demo</a>
              <a href={company.phoneHref} className="rounded-md border border-white/25 px-6 py-3.5 font-semibold transition hover:bg-white/10">Call {company.phone}</a>
            </div>
          </Reveal>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
