import { useQuery } from '@tanstack/react-query'
import { Check, Sparkles } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { Link, useSearchParams } from 'react-router'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Seo } from '@/components/seo/Seo'
import { ErrorState } from '@/components/states/States'
import { ICONS } from '@/components/ui/icons'
import { api } from '@/lib/api'
import { withLang } from '@/lib/queries'
import { PERIOD } from '@/lib/sales'
import { useText } from '@/lib/siteTexts'

export interface PricePlan {
  id: number
  name: string
  price: string | null
  period: 'one_time' | 'month' | 'year' | null
  description: string | null
  features: string[]
  is_highlighted: boolean
}
interface ProductPlans {
  product: { name: string; slug: string; icon: string | null; tagline: string | null }
  plans: PricePlan[]
}

export function PlanCard({ plan, productSlug, index = 0 }: { plan: PricePlan; productSlug: string; index?: number }) {
  const t = useText()
  const reduced = useReducedMotion()
  return (
    <motion.article
      initial={reduced ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className={`relative flex flex-col rounded-[1.75rem] border p-7 ${
        plan.is_highlighted
          ? 'border-teal-400/60 bg-gradient-to-b from-teal-500/15 to-[#0f2236] shadow-[0_30px_80px_-30px_rgba(79,192,191,0.55)]'
          : 'border-white/10 bg-[#0f2236]'
      }`}
    >
      {plan.is_highlighted && (
        <span className="absolute -top-3 left-7 inline-flex items-center gap-1 rounded-full bg-teal-500 px-3 py-1 text-xs font-bold text-navy-950">
          <Sparkles className="size-3.5" aria-hidden="true" /> {t('pricing.popular')}
        </span>
      )}
      <h3 className="font-display text-xl font-bold text-white">{plan.name}</h3>
      {plan.description && <p className="mt-2 text-sm text-white/60">{plan.description}</p>}
      <p className="mt-6 font-display text-3xl font-bold text-white">
        {plan.price ?? 'Contact us'}
        {plan.price && plan.period && <span className="ml-1.5 text-sm font-medium text-white/50">{PERIOD[plan.period]}</span>}
      </p>
      {plan.features.length > 0 && (
        <ul className="mt-6 flex-1 space-y-2.5 text-sm text-white/80">
          {plan.features.map((f) => (
            <li key={f} className="flex gap-2.5">
              <Check className="mt-0.5 size-4 shrink-0 text-teal-300" aria-hidden="true" />
              {f}
            </li>
          ))}
        </ul>
      )}
      <Link
        to={`/book-a-demo?product=${productSlug}`}
        className={`mt-8 inline-flex justify-center rounded-full px-5 py-3 text-sm font-semibold transition ${
          plan.is_highlighted ? 'bg-teal-500 text-navy-950 hover:bg-teal-400' : 'border border-white/20 text-white hover:bg-white/10'
        }`}
      >
        {t('pricing.choose')}
      </Link>
    </motion.article>
  )
}

/** Packages for every product that has prices (Admin → Pricing plans). */
export function PricingPage() {
  const t = useText()
  const [params, setParams] = useSearchParams()
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['plans'],
    queryFn: () => api.get<{ data: ProductPlans[] }>(withLang('/plans')).then((r) => r.data),
  })
  const selected = data?.find((d) => d.product.slug === params.get('product')) ?? data?.[0]

  return (
    <>
      <Seo title={t('pricing.seo.title')} description={t('pricing.hero.text')} />
      <PageHero crumbs={[{ label: 'Pricing' }]} eyebrow={<HeroBadge>{t('pricing.hero.eyebrow')}</HeroBadge>} title={t('pricing.hero.title')} text={t('pricing.hero.text')} />

      <section className="py-20">
        <div className="mx-auto max-w-(--container-content) px-6">
          {isPending && <div className="h-80 animate-pulse rounded-3xl bg-white/5" />}
          {isError && <ErrorState onRetry={() => void refetch()} />}
          {data && data.length === 0 && (
            <div className="mx-auto max-w-xl rounded-3xl border border-white/10 p-8 text-center text-white/70">
              <p>{t('pricing.empty')}</p>
              <Link to="/book-a-demo" className="mt-6 inline-flex rounded-full bg-teal-500 px-6 py-3 text-sm font-semibold text-navy-950 hover:bg-teal-400">Book a free demo</Link>
            </div>
          )}
          {selected && data && (
            <>
              {data.length > 1 && (
                <div role="tablist" aria-label="Product" className="mx-auto mb-12 flex max-w-full flex-wrap justify-center gap-2">
                  {data.map((d) => {
                    const Icon = (d.product.icon && ICONS[d.product.icon]) || Sparkles
                    const active = d.product.slug === selected.product.slug
                    return (
                      <button
                        key={d.product.slug}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => setParams({ product: d.product.slug }, { replace: true, preventScrollReset: true })}
                        className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition ${active ? 'border-teal-400 bg-teal-500 text-navy-950' : 'border-white/10 text-white/80 hover:bg-white/10'}`}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                        {d.product.name}
                      </button>
                    )
                  })}
                </div>
              )}
              <div role="tabpanel" aria-label={selected.product.name}>
                <div className={`grid gap-6 ${selected.plans.length >= 3 ? 'lg:grid-cols-3' : selected.plans.length === 2 ? 'md:grid-cols-2' : 'mx-auto max-w-md'}`}>
                  {selected.plans.map((p, i) => (
                    <PlanCard key={p.id} plan={p} productSlug={selected.product.slug} index={i} />
                  ))}
                </div>
                <p className="mt-10 text-center text-xs text-white/50">{t('pricing.note')}</p>
                <p className="mt-2 text-center">
                  <Link to={`/products/${selected.product.slug}`} className="text-sm font-semibold text-teal-300 hover:underline">About {selected.product.name} →</Link>
                </p>
              </div>
            </>
          )}
        </div>
      </section>
      <CtaBand />
    </>
  )
}
