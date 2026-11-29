import { CalendarCheck, ClipboardList, Handshake } from 'lucide-react'
import { useSearchParams } from 'react-router'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { Reveal } from '@/components/motion/Reveal'
import { Seo } from '@/components/seo/Seo'
import { QuoteForm } from '@/features/forms/QuoteForm'

const steps = [
  { icon: ClipboardList, title: 'Tell us about your business', text: 'Share what you need. It takes about two minutes.' },
  { icon: CalendarCheck, title: 'We arrange a visit or call', text: 'Our team contacts you to understand your requirements.' },
  { icon: Handshake, title: 'Receive your proposal', text: 'A clear quote for the system, setup and training.' },
]

export function QuotePage() {
  const [params] = useSearchParams()
  const product = params.get('product') ?? ''

  return (
    <>
      <Seo title="Request a quote" description="Request a quote or free demo for DIO Solutions software." />
      <PageHero
        crumbs={[{ label: 'Request a quote' }]}
        eyebrow={<HeroBadge>Free demo &amp; quote</HeroBadge>}
        title="Get a quote for your business"
        text="Tell us a little about your business. We will contact you to arrange a demo or an on-site visit."
      />

      <section className="py-24">
        <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.6fr]">
          <ol className="space-y-6">
            {steps.map((s, i) => (
              <Reveal key={s.title} delay={i * 0.08}>
                <li className="flex gap-5">
                  <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-navy-800 text-white">
                    <s.icon className="size-5" aria-hidden="true" />
                    <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-teal-600 text-xs font-bold">{i + 1}</span>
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
              <h2 className="font-display text-2xl font-bold text-white">Your details</h2>
              <p className="mt-2 mb-8 text-white/60">Fields marked * are required.</p>
              <QuoteForm initialProduct={product} />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  )
}
