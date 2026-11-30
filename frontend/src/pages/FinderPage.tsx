import { ArrowLeft, ArrowRight, RotateCcw, Sparkles } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Seo } from '@/components/seo/Seo'
import { ICONS } from '@/components/ui/icons'
import { useProducts, useSettings } from '@/lib/queries'
import { useText } from '@/lib/siteTexts'

interface Question {
  question: string
  answers: { label: string; products: string[] }[]
}

/** "Which system fits my business?" — questions come from Admin → Product finder. */
export function FinderPage() {
  const t = useText()
  const reduced = useReducedMotion()
  const { data: settings } = useSettings()
  const { data: products = [] } = useProducts()
  const questions = useMemo(() => {
    const raw = settings?.['quiz.questions']
    return Array.isArray(raw) ? (raw as Question[]).filter((q) => q.answers?.length) : []
  }, [settings])
  const [answers, setAnswers] = useState<number[]>([])
  const step = answers.length
  const done = questions.length > 0 && step >= questions.length

  // Every answer gives a point to its products; the top two (with any ties) are the suggestion.
  const ranked = useMemo(() => {
    const score = new Map<string, number>()
    answers.forEach((a, i) => questions[i]?.answers[a]?.products.forEach((slug) => score.set(slug, (score.get(slug) ?? 0) + 1)))
    const list = [...score].sort((a, b) => b[1] - a[1])
    const cut = list[1]?.[1] ?? list[0]?.[1] ?? 0
    return list.filter(([, s]) => s >= cut).slice(0, 3).map(([slug]) => products.find((p) => p.slug === slug)).filter((p) => !!p)
  }, [answers, questions, products])

  const q = questions[step]
  const slide = reduced ? {} : { initial: { opacity: 0, x: 40 }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: -40 } }

  return (
    <>
      <Seo title={t('finder.seo.title')} description={t('finder.hero.text')} />
      <PageHero crumbs={[{ label: 'Product finder' }]} eyebrow={<HeroBadge>{t('finder.hero.eyebrow')}</HeroBadge>} title={t('finder.hero.title')} text={t('finder.hero.text')} />
      <section className="py-16">
        <div className="mx-auto max-w-3xl px-6">
          {questions.length > 0 && (
            <div className="mb-8 flex items-center gap-3" aria-hidden="true">
              {questions.map((_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${i < step ? 'bg-teal-400' : i === step && !done ? 'bg-teal-400/40' : 'bg-white/10'}`} />
              ))}
            </div>
          )}
          <AnimatePresence mode="wait">
            {!done && q && (
              <motion.div key={step} {...slide} transition={{ duration: 0.3 }} className="rounded-[2rem] border border-white/10 bg-[#0f2236] p-6 sm:p-10">
                <p className="text-sm font-semibold text-teal-300">Question {step + 1} of {questions.length}</p>
                <h2 className="mt-2 font-display text-2xl font-bold text-white sm:text-3xl">{q.question}</h2>
                <div className="mt-8 grid gap-3 sm:grid-cols-2">
                  {q.answers.map((a, i) => (
                    <button
                      key={a.label}
                      type="button"
                      onClick={() => setAnswers((list) => [...list, i])}
                      className="group flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4 text-left font-medium text-white transition hover:border-teal-400/60 hover:bg-teal-500/10 focus-visible:outline-2 focus-visible:outline-teal-300"
                    >
                      {a.label}
                      <ArrowRight className="size-4 shrink-0 text-teal-300 opacity-0 transition group-hover:translate-x-1 group-hover:opacity-100" aria-hidden="true" />
                    </button>
                  ))}
                </div>
                {step > 0 && (
                  <button type="button" onClick={() => setAnswers((list) => list.slice(0, -1))} className="mt-6 inline-flex items-center gap-1.5 text-sm text-white/60 hover:text-white">
                    <ArrowLeft className="size-4" aria-hidden="true" /> Back
                  </button>
                )}
              </motion.div>
            )}
            {done && (
              <motion.div key="result" {...slide} transition={{ duration: 0.35 }} role="status">
                <div className="text-center">
                  <Sparkles className="mx-auto size-10 text-teal-300" aria-hidden="true" />
                  <h2 className="mt-4 font-display text-3xl font-bold text-white">{t('finder.result.title')}</h2>
                  <p className="mt-2 text-white/60">{t('finder.result.text')}</p>
                </div>
                <div className={`mt-10 grid gap-5 ${ranked.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                  {ranked.map((p, i) => {
                    const Icon = (p.icon && ICONS[p.icon]) || Sparkles
                    return (
                      <motion.article
                        key={p.slug}
                        initial={reduced ? false : { opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.15 + i * 0.1 }}
                        className={`rounded-[1.75rem] border p-7 ${i === 0 ? 'border-teal-400/60 bg-gradient-to-b from-teal-500/15 to-[#0f2236]' : 'border-white/10 bg-[#0f2236]'}`}
                      >
                        {i === 0 && <span className="mb-3 inline-block rounded-full bg-teal-500 px-3 py-1 text-xs font-bold text-navy-950">Best match</span>}
                        <div className="flex items-center gap-3">
                          <span className="grid size-11 place-items-center rounded-xl bg-white/10 text-teal-300"><Icon className="size-5" aria-hidden="true" /></span>
                          <h3 className="font-display text-xl font-bold text-white">{p.name}</h3>
                        </div>
                        {p.summary && <p className="mt-3 text-sm text-white/70">{p.summary}</p>}
                        <div className="mt-6 flex flex-wrap gap-2">
                          <Link to={`/book-a-demo?product=${p.slug}`} className="rounded-full bg-teal-500 px-4 py-2 text-sm font-semibold text-navy-950 hover:bg-teal-400">Book a demo</Link>
                          <Link to={`/products/${p.slug}`} className="rounded-full border border-white/20 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">Explore</Link>
                        </div>
                      </motion.article>
                    )
                  })}
                </div>
                <div className="mt-8 text-center">
                  <button type="button" onClick={() => setAnswers([])} className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/70 hover:text-white">
                    <RotateCcw className="size-4" aria-hidden="true" /> {t('finder.restart')}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {questions.length === 0 && settings && (
            <p className="text-center text-white/60">
              The product finder is being prepared. <Link to="/products" className="text-teal-300 underline">See all products</Link>
            </p>
          )}
        </div>
      </section>
    </>
  )
}
