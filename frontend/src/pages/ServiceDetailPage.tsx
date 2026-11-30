import { CheckCircle2 } from 'lucide-react'
import { useParams } from 'react-router'
import { ProductCard, ServiceCard } from '@/components/cards/ContentCards'
import { CtaBand } from '@/components/layout/CtaBand'
import { HeroBadge, PageHero } from '@/components/layout/PageHero'
import { SectionIntro } from '@/components/layout/SectionIntro'
import { Reveal } from '@/components/motion/Reveal'
import { SeoFromApi } from '@/components/seo/Seo'
import { ErrorState, Skeleton } from '@/components/states/States'
import { FaqAccordion } from '@/components/ui/Accordion'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { DynamicIcon } from '@/components/ui/DynamicIcon'
import { RichText } from '@/components/ui/RichText'
import { ApiError } from '@/lib/api'
import { useProducts, useService, useServices } from '@/lib/queries'
import { NotFoundPage } from './NotFoundPage'
import { useText } from '@/lib/siteTexts'

function ListBlock({ eyebrow, title, items }: { eyebrow: string; title: string; items: string[] }) {
  if (items.length === 0) return null
  return (
    <section className="py-20">
      <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-2">
        <SectionIntro eyebrow={eyebrow} title={title} />
        <ul className="space-y-4">
          {items.map((item, i) => (
            <Reveal key={item} delay={i * 0.06}>
              <li className="flex gap-4 rounded-2xl bg-white/[0.04] p-5">
                <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-teal-400" aria-hidden="true" />
                <span className="text-white">{item}</span>
              </li>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function ServiceDetailPage() {
  const t = useText()
  const { slug = '' } = useParams()
  const { data: service, isPending, error, refetch } = useService(slug)
  const { data: allServices = [] } = useServices()
  const { data: allProducts = [] } = useProducts()

  if (isPending)
    return (
      <div className="-mt-20 h-[30rem] bg-navy-950 pt-20">
        <Skeleton className="mx-auto mt-40 h-12 max-w-md opacity-20" />
      </div>
    )
  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />
  if (error || !service) {
    return (
      <div className="px-6 py-32">
        <ErrorState onRetry={() => void refetch()} />
      </div>
    )
  }

  const position = allServices.findIndex((s) => s.slug === service.slug)
  const otherServices = allServices.filter((s) => s.slug !== service.slug)
  const products = service.products.length > 0 ? service.products : allProducts

  return (
    <>
      <SeoFromApi seo={service.seo} />
      <PageHero
        crumbs={[{ label: 'Services', to: '/services' }, { label: service.title }]}
        eyebrow={
          <HeroBadge>
            <DynamicIcon icon={service.icon} className="size-4" />{' '}
            {position >= 0 ? `Step ${position + 1} of ${allServices.length}` : t('service.hero.badge')}
          </HeroBadge>
        }
        title={service.title}
        text={service.summary}
      >
        <ButtonLink to="/request-a-quote" arrow magnetic>
          Request a visit
        </ButtonLink>
        <ButtonLink to="/contact" variant="outline-dark">
          Ask a question
        </ButtonLink>
      </PageHero>

      {service.body && (
        <section className="py-24">
          <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.4fr]">
            <SectionIntro
              eyebrow={t('service.overview.eyebrow')}
              title={t('service.overview.title', { name: service.title.toLowerCase() })}
            />
            <Reveal>
              <RichText html={service.body} />
            </Reveal>
          </div>
        </section>
      )}

      <ListBlock eyebrow={t('service.problems.eyebrow')} title={t('service.problems.title')} items={service.problems} />
      <ListBlock
        eyebrow={t('service.deliverables.eyebrow')}
        title={t('service.deliverables.title')}
        items={service.deliverables}
      />

      {products.length > 0 && (
        <section className="bg-white/[0.04] py-24">
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow={t('service.products.eyebrow')} title={t('service.products.title')} />
            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p, i) => (
                <Reveal key={p.slug} delay={(i % 3) * 0.08}>
                  <ProductCard product={p} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {service.faqs.length > 0 && (
        <section className="py-24">
          <div className="mx-auto grid max-w-(--container-content) gap-12 px-6 lg:grid-cols-[1fr_1.5fr]">
            <SectionIntro eyebrow={t('service.faq.eyebrow')} title={t('service.faq.title')} />
            <FaqAccordion faqs={service.faqs} />
          </div>
        </section>
      )}

      {otherServices.length > 0 && (
        <section className="py-24">
          <div className="mx-auto max-w-(--container-content) px-6">
            <SectionIntro eyebrow={t('service.others.eyebrow')} title={t('service.others.title')} />
            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {otherServices.map((s) => (
                <Reveal key={s.slug}>
                  <ServiceCard service={s} index={allServices.findIndex((x) => x.slug === s.slug)} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <CtaBand />
    </>
  )
}
