import { CalendarCheck, Clock, Video } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { BookingForm } from '@/features/forms/BookingForm'
import { useText } from '@/lib/siteTexts'

export function BookDemoPage() {
  const t = useText()
  const [params] = useSearchParams()
  const points = [
    { icon: Clock, title: 'About one hour', text: 'We walk you through the system using examples from your type of business.' },
    { icon: Video, title: 'Online, by phone or on-site', text: 'Choose what suits you. On-site visits are available in most areas.' },
    { icon: CalendarCheck, title: 'Free, with no obligation', text: 'Ask anything. We send you a quote afterwards only if you want one.' },
  ]

  return (
    <>
      <Seo title={t('booking.seo.title')} description={t('booking.hero.text')} />
      <PageHero crumbs={[{ label: 'Book a demo' }]} eyebrow={<HeroBadge>{t('booking.hero.eyebrow')}</HeroBadge>} title={t('booking.hero.title')} text={t('booking.hero.text')} />

      <section className="py-20">
        <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.8fr]">
          <div className="space-y-6">
            {points.map((p, i) => (
              <Reveal key={p.title} delay={i * 0.08}>
                <div className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-navy-800 text-teal-300">
                    <p.icon className="size-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-semibold text-white">{p.title}</span>
                    <span className="mt-1 block text-sm text-white/60">{p.text}</span>
                  </span>
                </div>
              </Reveal>
            ))}
            <Link to="/request-a-quote" className="inline-block text-sm font-semibold text-teal-300 underline-offset-4 hover:underline">
              {t('booking.quote.link')} →
            </Link>
          </div>
          {/* min-w-0: the scrollable row of days must not widen the page */}
          <Reveal delay={0.1} className="min-w-0">
            <div className="rounded-[2rem] border border-white/10 bg-[#0f2236] p-6 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)] sm:p-10">
              <BookingForm initialProduct={params.get('product') ?? ''} />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
