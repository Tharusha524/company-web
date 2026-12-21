import { CalendarCheck, ClipboardList, Handshake } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { QuoteForm } from '@/features/forms/QuoteForm'
import { useText } from '@/lib/siteTexts'

export function QuotePage() {
  const t = useText()
  const steps = [
    { icon: ClipboardList, title: t('quote.step1.title'), text: t('quote.step1.text') },
    { icon: CalendarCheck, title: t('quote.step2.title'), text: t('quote.step2.text') },
    { icon: Handshake, title: t('quote.step3.title'), text: t('quote.step3.text') },
  ]
  const [params] = useSearchParams()
  const product = params.get('product') ?? ''

  return (
    <>
      <Seo title={t('quote.seo.title')} description={t('quote.seo.description')} />
      <PageHero
        crumbs={[{ label: 'Request a quote' }]}
        eyebrow={<HeroBadge>{t('quote.hero.eyebrow')}</HeroBadge>}
        title={t('quote.hero.title')}
        text={t('quote.hero.text')}
      />

      <section className="py-24">
        <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.6fr]">
          <ol className="space-y-6">
            {steps.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.08}>
                <li className="flex gap-5">
                  <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-navy-800 text-white">
                    <s.icon className="size-5" aria-hidden="true" />
                    <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-teal-600 text-xs font-bold">
                      {i + 1}
                    </span>
                  </span>
                  <span>
                    <span className="block font-semibold text-white">{s.title}</span>
                    <span className="mt-1 block text-sm text-white/60">{s.text}</span>
                  </span>
                </li>
              </Reveal>
            ))}
          </ol>

          <Reveal delay={0.1}>
            <div className="rounded-[2rem] border border-white/10 bg-[#0f2236] p-6 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)] sm:p-10">
              <h2 className="font-display text-2xl font-bold text-white">{t('quote.form.title')}</h2>
              <p className="mt-2 mb-8 text-white/60">{t('quote.form.text')}</p>
              <QuoteForm initialProduct={product} initialDescription={params.get('details')?.slice(0, 1500)} />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
