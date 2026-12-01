import { UserRound } from 'lucide-react'
import { CtaBand } from '@/components/layout/CtaBand'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { GlowCard } from '@/components/motion/GlowCard'
import { Reveal } from '@/components/motion/Reveal'
import { FaqAccordion } from '@/components/ui/Accordion'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import { RichText } from '@/components/ui/RichText'
import { useTeam } from '@/lib/queries'
import { cta, list, text } from '@/lib/sections'
import { DynamicForm } from '@/features/forms/DynamicForm'
import type { Faq, PageSection } from '@/types/content'

interface CardItem {
  icon?: string
  title: string
  text?: string
}

function TeamSection({ data }: { data: PageSection['data'] }) {
  const { data: team = [] } = useTeam()
  if (team.length === 0) return null

  return (
    <section className="bg-white/[0.04] py-24">
      <div className="mx-auto max-w-(--container-content) px-6">
        <SectionIntro eyebrow={text(data, 'eyebrow') ?? undefined} title={text(data, 'title') ?? 'Our team'} />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {team.map((m, i) => (
            <Reveal key={m.name} delay={(i % 4) * 0.08}>
              <GlowCard className="group h-full rounded-3xl border border-white/10 bg-[#0f2236] p-6 text-center">
                <div className="mx-auto grid size-28 place-items-center overflow-hidden rounded-full bg-linear-to-br from-navy-800 to-navy-950 ring-4 ring-teal-100 transition group-hover:ring-teal-500/40">
                  {m.photo ? (
                    <img src={m.photo.url} alt={m.photo.alt || m.name} className="size-full object-cover" loading="lazy" />
                  ) : (
                    <UserRound className="size-12 text-white/70" aria-hidden="true" />
                  )}
                </div>
                <h3 className="mt-5 font-display text-lg font-bold text-white">{m.name}</h3>
                <p className="mt-1 text-sm font-medium text-teal-300">{m.role}</p>
                {m.bio && <p className="mt-3 text-sm leading-relaxed text-white/60">{m.bio}</p>}
              </GlowCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/** Renders structured CMS page sections. Unknown section types are skipped safely. */
export function SectionRenderer({ sections, narrow = false }: { sections: PageSection[]; narrow?: boolean }) {
  return (
    <>
      {sections.map((section, index) => {
        const { type, data } = section
        const key = `${type}-${index}`

        switch (type) {
          case 'rich_text': {
            const html = text(data, 'html')
            if (!html) return null
            const title = text(data, 'title')
            return (
              <section key={key} className="py-20">
                <div className={`mx-auto px-6 ${narrow || !title ? 'max-w-3xl' : 'grid max-w-(--container-content) gap-12 lg:grid-cols-[1fr_1.4fr]'}`}>
                  {title && <SectionIntro eyebrow={text(data, 'eyebrow') ?? undefined} title={title} />}
                  <Reveal>
                    <RichText html={html} />
                  </Reveal>
                </div>
              </section>
            )
          }
          case 'cards': {
            const items = list<CardItem>(data, 'items')
            if (items.length === 0) return null
            return (
              <section key={key} className={`py-24 ${index % 2 ? 'bg-white/[0.04]' : ''}`}>
                <div className="mx-auto max-w-(--container-content) px-6">
                  <SectionIntro eyebrow={text(data, 'eyebrow') ?? undefined} title={text(data, 'title') ?? ''} />
                  <div className={`mt-12 grid gap-5 sm:grid-cols-2 ${items.length >= 4 ? 'lg:grid-cols-4' : items.length === 3 ? 'lg:grid-cols-3' : ''}`}>
                    {items.map((item, i) => (
                      <Reveal key={item.title} delay={(i % 4) * 0.08}>
                        <GlowCard className="group h-full rounded-3xl border border-white/10 bg-[#0f2236] p-7">
                          <span className="grid size-12 place-items-center rounded-xl bg-navy-800 text-white transition group-hover:bg-teal-600">
                            <DynamicIcon icon={item.icon} className="size-5" />
                          </span>
                          <h3 className="mt-5 text-lg font-semibold text-white">{item.title}</h3>
                          {item.text && <p className="mt-2 text-sm leading-relaxed text-white/60">{item.text}</p>}
                        </GlowCard>
                      </Reveal>
                    ))}
                  </div>
                </div>
              </section>
            )
          }
          case 'faq': {
            const items = list<Faq>(data, 'items')
            if (items.length === 0) return null
            return (
              <section key={key} className="py-20">
                <div className="mx-auto max-w-3xl px-6">
                  <FaqAccordion faqs={items} />
                </div>
              </section>
            )
          }
          case 'team':
            return <TeamSection key={key} data={data} />
          case 'form': {
            const slug = text(data, 'form')
            if (!slug) return null
            return (
              <section key={key} id={slug} className="scroll-mt-24 py-20">
                <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.6fr]">
                  <SectionIntro eyebrow={text(data, 'eyebrow') ?? undefined} title={text(data, 'title') ?? ''} />
                  <Reveal>
                    <div className="rounded-[2rem] border border-white/10 bg-[#0f2236] p-6 sm:p-10">
                      <DynamicForm slug={slug} showTitle={false} />
                    </div>
                  </Reveal>
                </div>
              </section>
            )
          }
          case 'cta': {
            const button = cta(data, 'button')
            return <CtaBand key={key} title={text(data, 'title') ?? undefined} text={text(data, 'text') ?? undefined} button={button ?? undefined} />
          }
          default:
            return null
        }
      })}
    </>
  )
}
